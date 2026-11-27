import { AUDIT_ISSUE_TYPES } from "@/shared/audit-issues";
import type { BriefInput, BriefRankMover } from "@/shared/project-brief";
import type { BriefMapsScan } from "@/shared/project-brief-maps";

/** Map the overview payload and the Search Console overview to brief input.
 *  Shared so the page and the MCP tool cannot drift. */
export function toBriefInput(
  overview: {
    rank: {
      trackedKeywords: number;
      lastCheckedAt: string | null;
      movers: BriefRankMover[];
    } | null;
    audit: {
      status: "running" | "completed" | "failed";
      startedAt: string;
      pagesCrawled: number;
      criticalIssues: { issueType: string; pages: number }[];
    } | null;
    backlinks: BriefInput["backlinks"];
    /** Optional so a payload from before Maps joined the brief still reads. */
    maps?: {
      campaignId: string;
      name: string;
      latest: BriefMapsScan & { query: string };
      previous: BriefMapsScan | null;
    }[];
  },
  searchConsole:
    | {
        connected: true;
        range: { endDate: string };
        totals: { clicks: number };
        prevTotals: { clicks: number };
        strikingDistance: NonNullable<
          BriefInput["searchConsole"]
        >["strikingDistance"];
      }
    | { connected: false }
    | null
    | undefined,
  now: Date,
  searchConsoleMissing?: string,
): BriefInput {
  return {
    now,
    searchConsoleMissing,
    rank: overview.rank,
    audit: overview.audit && {
      ...overview.audit,
      criticalIssues: overview.audit.criticalIssues.map((issue) => ({
        ...issue,
        title: issueTitle(issue.issueType),
      })),
    },
    backlinks: overview.backlinks,
    maps: (overview.maps ?? []).map((m) => ({ ...m, query: m.latest.query })),
    searchConsole:
      searchConsole && searchConsole.connected
        ? {
            endDate: searchConsole.range.endDate,
            clicks: searchConsole.totals.clicks,
            prevClicks: searchConsole.prevTotals.clicks,
            strikingDistance: searchConsole.strikingDistance,
          }
        : null,
  };
}

function issueTitle(issueType: string): string {
  const known = (AUDIT_ISSUE_TYPES as Record<string, { title: string }>)[
    issueType
  ];
  return known?.title ?? issueType.replaceAll("_", " ");
}
