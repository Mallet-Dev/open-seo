import { describe, expect, it } from "vitest";
import {
  pushRecent,
  rankCommands,
  scoreCommand,
  type CommandEntry,
} from "./command-search";

const entries: CommandEntry[] = [
  { id: "dash", label: "Dashboard", group: "Overview" },
  {
    id: "gsc",
    label: "GSC Insights",
    group: "Search performance",
    keywords: ["search console", "clicks", "impressions"],
  },
  {
    id: "maps",
    label: "Maps",
    group: "Local search",
    keywords: ["local rankings", "map pack"],
  },
  {
    id: "domain",
    label: "Domain Overview",
    group: "Research",
    keywords: ["competitor"],
  },
];

describe("command search", () => {
  it("finds a tool by the job a person remembers, not its internal name", () => {
    expect(rankCommands(entries, "clicks").map((e) => e.id)).toEqual(["gsc"]);
    expect(rankCommands(entries, "map pack").map((e) => e.id)).toEqual([
      "maps",
    ]);
    expect(rankCommands(entries, "competitor").map((e) => e.id)).toEqual([
      "domain",
    ]);
  });

  it("requires every typed word to match", () => {
    expect(rankCommands(entries, "local clicks")).toEqual([]);
  });

  it("ranks a label prefix above a keyword match", () => {
    const withOverlap: CommandEntry[] = [
      { id: "kw", label: "Rank Tracking", group: "x", keywords: ["maps"] },
      { id: "maps", label: "Maps", group: "Local search" },
    ];
    expect(rankCommands(withOverlap, "map").map((e) => e.id)).toEqual([
      "maps",
      "kw",
    ]);
  });

  it("puts recent commands first when nothing is typed", () => {
    expect(
      rankCommands(entries, "", ["maps", "domain"]).map((e) => e.id),
    ).toEqual(["maps", "domain", "dash", "gsc"]);
  });

  it("ignores case and extra spaces", () => {
    expect(scoreCommand(entries[1], "  SEARCH   console ")).not.toBeNull();
  });

  it("keeps the recent list unique and bounded", () => {
    expect(pushRecent(["a", "b", "c"], "b", 3)).toEqual(["b", "a", "c"]);
    expect(pushRecent(["a", "b", "c"], "d", 3)).toEqual(["d", "a", "b"]);
  });
});
