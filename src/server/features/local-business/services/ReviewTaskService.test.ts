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
vi.mock("@/db/schema", () => schema);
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
