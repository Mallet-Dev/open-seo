import { describe, expect, it } from "vitest";
import {
  buildProjectBrief,
  clicksIfTop3,
  type BriefInput,
} from "@/shared/project-brief";

const now = new Date("2026-11-27T12:00:00Z");

function input(overrides: Partial<BriefInput> = {}): BriefInput {
  return {
    now,
    rank: null,
    audit: null,
    backlinks: null,
    searchConsole: null,
    maps: [],
    ...overrides,
  };
}

describe("buildProjectBrief", () => {
  it("puts high priority first, then more estimated clicks", () => {
    const brief = buildProjectBrief(
      input({
        searchConsole: {
          endDate: "2026-11-24",
          clicks: 100,
          prevClicks: 100,
          strikingDistance: [
            {
              query: "small",
              page: "/a",
              clicks: 0,
              impressions: 100,
              position: 9,
            },
            {
              query: "big",
              page: "/b",
              clicks: 0,
              impressions: 400,
              position: 8,
            },
          ],
        },
        audit: {
          status: "completed",
          startedAt: "2026-11-20",
          pagesCrawled: 40,
          criticalIssues: [
            { issueType: "broken_link", title: "Broken link", pages: 2 },
          ],
        },
      }),
    );
    expect(brief.actions.map((a) => a.id)).toEqual([
      "audit:broken_link",
      "striking:big",
      "striking:small",
    ]);
  });

  it("reports a missing source as missing, never as a zero or an all-clear", () => {
    const brief = buildProjectBrief(
      input({
        backlinks: {
          capturedAt: "2026-11-20",
          referringDomains: null,
          newReferringDomains: null,
          lostReferringDomains: null,
        },
      }),
    );
    expect(brief.actions).toEqual([]);
    expect(
      Object.fromEntries(brief.coverage.map((c) => [c.source, c.state])),
    ).toEqual({
      rankings: "missing",
      searchConsole: "missing",
      audit: "missing",
      backlinks: "fresh",
      maps: "missing",
    });
  });

  it("flags a source past its freshness window as stale", () => {
    const brief = buildProjectBrief(
      input({
        rank: { trackedKeywords: 5, lastCheckedAt: "2026-11-01", movers: [] },
      }),
    );
    expect(brief.coverage.find((c) => c.source === "rankings")?.state).toBe(
      "stale",
    );
  });
});

it("sizes a striking-distance gain as top-3 clicks minus current clicks", () => {
  expect(clicksIfTop3({ impressions: 1000, clicks: 30 })).toBe(70);
  expect(clicksIfTop3({ impressions: 100, clicks: 50 })).toBe(0);
});
