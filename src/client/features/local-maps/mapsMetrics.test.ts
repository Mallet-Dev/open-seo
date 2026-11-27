import { expect, it } from "vitest";
import { mapsGridMetrics, mapsRivals } from "@/shared/maps-metrics";
import { mapsFixture } from "./mapsFixture";

const run = mapsFixture("11000000-0000-4000-8000-000000000001", false);
const tracked = { kind: "cid" as const, value: "example-northline" };

it("leaves failed, excluded and unobserved points out, and scores not found as depth + 1 only in ATRP", () => {
  const absent = mapsGridMetrics(run, { kind: "cid", value: "not-returned" });
  // 25 points minus one failed, one excluded and one unobserved.
  expect(absent).toMatchObject({
    successful: 22,
    found: 0,
    top3: 0,
    top3Share: 0,
    arp: null,
    atrp: 21,
  });
  // Found at every successful point, so the not-found score never applies.
  const own = mapsGridMetrics(run, tracked);
  expect(own.found).toBe(22);
  expect(own.atrp).toBe(own.arp);
});

it("ranks businesses by top-3 points and always keeps the tracked one", () => {
  const rivals = mapsRivals(run, tracked, "Northline Tile");
  expect(rivals[0]).toMatchObject({ name: "Atlas Surfaces", top3: 22 });
  expect(rivals.filter((rival) => rival.tracked)).toMatchObject([
    { name: "Northline Tile", top3: 5 },
  ]);
});

it("names a business returned without a title as unavailable, never by its ID", () => {
  const unnamed = mapsFixture("11000000-0000-4000-8000-000000000001", false);
  for (const point of unnamed.points)
    if (point.status === "success")
      for (const result of point.results)
        if (result.cid === "example-atlas") result.title = null;
  expect(
    mapsRivals(unnamed, tracked, "Northline Tile").find(
      (rival) => rival.identity.value === "example-atlas",
    ),
  ).toMatchObject({ name: "Business name unavailable", nameMissing: true });
});
