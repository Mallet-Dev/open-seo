import { ReviewSnapshotService as snapshots } from "./ReviewSnapshotService";
import { normalizeReviewEvidence } from "./normalizeReviewEvidence";
import { reviewTaskRequestSchema } from "@/shared/local-reviews";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as schema from "@/db/local-reviews.schema";
import { ReviewTaskService as service } from "./ReviewTaskService";
import { ReviewTaskRepository as repository } from "../repositories/ReviewTaskRepository";

const state = await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  return {
    store: new AsyncLocalStorage<unknown>(),
    submit: vi.fn(),
    collect: vi.fn(),
  };
});
vi.mock("@/db", () => ({
  get db() {
    return state.store.getStore();
  },
}));
vi.mock("@/db/schema", async () => import("@/db/local-reviews.schema"));
vi.mock("@/db/d1/client", () => ({
  get d1Db() {
    return state.store.getStore();
  },
}));
vi.mock("@/db/pg/client", () => ({ pgDb: {} }));
vi.mock("@/db/provider", () => ({ getDatabaseProvider: () => "d1" }));
vi.mock("./BusinessReviewsService", () => ({
  BusinessReviewsService: { submit: state.submit, collect: state.collect },
}));
const scope = { projectId: "p1", organizationId: "o1" };
const billing = { ...scope, userId: "u1", userEmail: "fixture@example.test" };
const request = {
  business: { kind: "cid", value: "invented-business" },
  locationCode: 2124,
  languageCode: "en",
};
const id = "11000000-0000-4000-8000-000000000001";
let directory: string;
let clients: ReturnType<typeof createClient>[];
let databases: ReturnType<typeof drizzle>[];
const call = <T>(fn: () => Promise<T>, index = 0) =>
  state.store.run(databases[index], fn);
function reopen() {
  clients = [0, 1].map(() =>
    createClient({ url: `file:${join(directory, "tasks.db")}` }),
  );
  databases = clients.map((client) => drizzle(client, { schema }));
}
beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), "openseo-review-admission-"));
  reopen();
  await clients[0].executeMultiple(
    "CREATE TABLE organization(id text primary key); CREATE TABLE projects(id text primary key); INSERT INTO organization VALUES ('o1'),('o2'); INSERT INTO projects VALUES ('p1'),('p2');",
  );
  await clients[0].executeMultiple(
    readFileSync("drizzle/0046_business_review_tasks.sql", "utf8"),
  );
  await clients[0].executeMultiple(
    readFileSync("drizzle/0047_business_review_snapshots.sql", "utf8"),
  );
  state.submit.mockReset().mockResolvedValue("google:task-1");
  state.collect.mockReset().mockResolvedValue({
    outcome: { status: "completed", result: { items: [] } },
  });
  await call(() => service.prepare(scope, id, request));
});
afterEach(() => {
  clients.forEach((client) => client.close());
  rmSync(directory, { recursive: true, force: true });
  vi.restoreAllMocks();
});

it("admits exactly one post across independent clients and persists the handle before collection", async () => {
  await Promise.all([
    call(() => service.start(scope, id, billing), 0),
    call(() => service.start(scope, id, billing), 1),
  ]);
  expect(state.submit).toHaveBeenCalledTimes(1);
  expect(state.submit).toHaveBeenCalledWith(
    {
      cid: "invented-business",
      locationCode: 2124,
      languageCode: "en",
      depth: 20,
      sortBy: "newest",
      includeOtherSources: false,
    },
    billing,
  );
  expect(state.collect).not.toHaveBeenCalled();
  clients.forEach((client) => client.close());
  reopen();
  expect((await call(() => service.read(scope, id))).providerTaskId).toBe(
    "google:task-1",
  );
  await call(() => service.start(scope, id, billing));
  await call(() => service.collect(scope, id, billing));
  expect(state.submit).toHaveBeenCalledTimes(1);
  expect(state.collect).toHaveBeenCalledWith(
    { mode: "resume", taskId: "google:task-1" },
    billing,
  );
});
it("keeps immutable request and handle bindings with project and organisation isolation", async () => {
  await expect(
    call(() => service.prepare(scope, id, { ...request, depth: 30 })),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  for (const other of [
    { ...scope, projectId: "p2" },
    { ...scope, organizationId: "o2" },
  ]) {
    await expect(call(() => service.read(other, id))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      call(() => service.collect(other, id, { ...billing, ...other })),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      call(() => service.prepare(other, id, request)),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  }
  await expect(
    call(() => service.start(scope, id, { ...billing, organizationId: "o2" })),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await call(() => service.start(scope, id, billing));
  await call(() => repository.attach(scope, id, "google:task-1"));
  await expect(
    call(() => repository.attach(scope, id, "google:other")),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  expect(state.submit).toHaveBeenCalledTimes(1);
});
it("retains unknown and interrupted claims across restart without reposting", async () => {
  state.submit.mockRejectedValueOnce(new Error("response lost"));
  const failed = await call(() => service.start(scope, id, billing));
  expect(failed.recovery).toMatchObject({
    id,
    state: "unknown",
    providerTaskId: null,
  });
  const interruptedId = crypto.randomUUID();
  await call(() => service.prepare(scope, interruptedId, request));
  expect(await call(() => repository.claim(scope, interruptedId))).toBe(true);
  clients.forEach((client) => client.close());
  reopen();
  for (const taskId of [id, interruptedId]) {
    await call(() => service.start(scope, taskId, billing));
    await expect(
      call(() => service.collect(scope, taskId, billing)),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  }
  expect((await call(() => service.read(scope, id))).state).toBe("unknown");
  expect((await call(() => service.read(scope, interruptedId))).state).toBe(
    "submitting",
  );
  expect(state.submit).toHaveBeenCalledTimes(1);
});
it("returns the known handle with its scoped UUID when attachment fails and never posts again", async () => {
  vi.spyOn(repository, "attach").mockRejectedValueOnce(
    new Error("storage unavailable"),
  );
  const result = await call(() => service.start(scope, id, billing));
  expect(result.recovery).toEqual({
    ...scope,
    id,
    providerTaskId: "google:task-1",
    state: "unknown",
  });
  await call(() => service.start(scope, id, billing));
  expect(state.submit).toHaveBeenCalledTimes(1);
});
it("canonicalizes extended sorting and rejects invalid requests before submission", async () => {
  const other = crypto.randomUUID();
  await call(() =>
    service.prepare(scope, other, {
      ...request,
      includeOtherSources: true,
      sortBy: "newest",
    }),
  );
  await expect(
    call(() =>
      service.prepare(scope, other, {
        ...request,
        includeOtherSources: true,
        sortBy: "lowest_rating",
      }),
    ),
  ).resolves.toMatchObject({ sortBy: "relevant" });
  await expect(
    call(() =>
      service.prepare(scope, crypto.randomUUID(), { ...request, depth: 0 }),
    ),
  ).rejects.toThrow();
  await expect(
    call(() =>
      service.prepare(scope, crypto.randomUUID(), {
        ...request,
        languageCode: "english",
      }),
    ),
  ).rejects.toThrow();
  expect(state.submit).not.toHaveBeenCalled();
});

it("reopens an ordered snapshot without recollecting and scopes all saved evidence", async () => {
  await call(() => service.start(scope, id, billing));
  state.collect.mockResolvedValueOnce({
    outcome: {
      status: "completed",
      result: {
        cid: "invented-business",
        reviews_count: 73,
        items: [
          { review_id: "duplicate", review_text: "First", owner_answer: null },
          { review_id: "duplicate", review_text: "Second" },
        ],
      },
    },
  });
  const result = await call(() => service.collect(scope, id, billing));
  expect(result.status).toBe("completed");
  if (result.status !== "completed") throw Error("Expected snapshot");
  expect(result.snapshot.rows.map((row) => row.text)).toEqual([
    "First",
    "Second",
  ]);
  expect(result.snapshot.reportedReviewCount).toBe(73);
  expect(result.snapshot.rows.map((row) => row.replyState)).toEqual([
    "absent",
    "unknown",
  ]);
  clients.forEach((client) => client.close());
  reopen();
  expect(await call(() => service.collect(scope, id, billing))).toEqual(result);
  expect(state.collect).toHaveBeenCalledTimes(1);
  for (const other of [
    { ...scope, projectId: "p2" },
    { ...scope, organizationId: "o2" },
  ]) {
    expect(await call(() => snapshots.read(other, id))).toBeNull();
    await expect(
      call(() => service.collect(other, id, { ...billing, ...other })),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  }
});
it("atomically rolls back a rejected review row and preserves the first complete publication", async () => {
  await call(() => service.start(scope, id, billing));
  const evidence = normalizeReviewEvidence(
    { items: [{ review_text: "First" }, { review_text: "Second" }] },
    reviewTaskRequestSchema.parse(request),
    "2026-11-15T12:00:00Z",
  );
  await clients[0].execute(
    "CREATE TRIGGER fail_review_row BEFORE INSERT ON business_review_rows WHEN NEW.ordinal=1 BEGIN SELECT RAISE(ABORT, 'invented interruption'); END",
  );
  await expect(
    call(() => snapshots.publish(scope, id, evidence)),
  ).rejects.toThrow();
  for (const table of ["business_review_snapshots", "business_review_rows"])
    expect(
      (await clients[0].execute(`SELECT count(*) AS n FROM ${table}`)).rows[0]
        .n,
    ).toBe(0);
  expect(await call(() => snapshots.read(scope, id))).toBeNull();
  await clients[0].execute("DROP TRIGGER fail_review_row");
  const results = await Promise.all([
    call(() => snapshots.publish(scope, id, evidence), 0),
    call(
      () =>
        snapshots.publish(scope, id, {
          ...evidence,
          retrievedAt: "2026-11-16T12:00:00Z",
        }),
      1,
    ),
  ]);
  expect(results[0]).toEqual(results[1]);
  await expect(
    call(() => snapshots.publish(scope, id, { ...evidence, title: "changed" })),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  expect((await call(() => snapshots.read(scope, id)))?.rows).toHaveLength(2);
});
it("keeps pending and malformed collections unpublished, and saves an explicit empty result", async () => {
  await call(() => service.start(scope, id, billing));
  state.collect.mockResolvedValueOnce({
    outcome: { status: "pending", result: null },
  });
  expect(await call(() => service.collect(scope, id, billing))).toEqual({
    status: "processing",
  });
  state.collect.mockResolvedValueOnce({
    outcome: { status: "completed", result: { reviews_count: 0 } },
  });
  await expect(
    call(() => service.collect(scope, id, billing)),
  ).rejects.toThrow();
  expect(await call(() => snapshots.read(scope, id))).toBeNull();
  state.collect.mockResolvedValueOnce({
    outcome: { status: "completed", result: null },
  });
  const result = await call(() => service.collect(scope, id, billing));
  expect(result.status).toBe("completed");
  if (result.status !== "completed") throw Error("Expected snapshot");
  expect(result.snapshot).toMatchObject({
    resultKind: "empty",
    reportedReviewCount: null,
    ratingValue: null,
    rows: [],
  });
});

it("rejects altered and incomplete stored evidence instead of presenting it as a complete snapshot", async () => {
  await call(() => service.start(scope, id, billing));
  state.collect.mockResolvedValueOnce({
    outcome: {
      status: "completed",
      result: { items: [{ review_text: "Original" }] },
    },
  });
  await call(() => service.collect(scope, id, billing));
  await clients[0].execute("UPDATE business_review_rows SET text='Changed'");
  await expect(call(() => snapshots.read(scope, id))).rejects.toThrow(
    "digest does not match",
  );
  await clients[0].execute("DELETE FROM business_review_rows");
  await expect(call(() => snapshots.read(scope, id))).rejects.toThrow(
    "incomplete",
  );
  expect(state.collect).toHaveBeenCalledTimes(1);
});
