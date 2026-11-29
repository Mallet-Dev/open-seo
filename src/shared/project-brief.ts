/**
 * The project brief: one ranked list of what to do next, built from data the
 * project already stores or reads for free (rank snapshots, the latest audit,
 * the backlink snapshot, Search Console). The overview page and the
 * `get_project_brief` MCP tool both call `buildProjectBrief`, so a person and
 * an agent see the same actions in the same order.
 *
 * Missing is not zero: a source with no data shows up in `coverage` as
 * "missing", never as an empty list of problems.
 */

import {
  mapsActions,
  mapsWins,
  pct,
  type BriefMapsCampaign,
} from "@/shared/project-brief-maps";

export type BriefPriority = "high" | "medium" | "low";

export type BriefSourceKey =
  | "rankings"
  | "searchConsole"
  | "audit"
  | "backlinks"
  | "maps";

export type BriefCoverage = {
  source: BriefSourceKey;
  label: string;
  state: "fresh" | "stale" | "missing";
  asOf: string | null;
  detail: string;
};

export type BriefAction = {
  id: string;
  kind:
    | "rank_drop"
    | "striking_distance"
    | "audit_critical"
    | "links_lost"
    | "clicks_down"
    | "maps_share_down"
    | "maps_rival_ahead";
  priority: BriefPriority;
  title: string;
  evidence: string;
  /** Estimated monthly clicks at stake, when the inputs support an estimate. */
  clicksAtStake: number | null;
  source: BriefSourceKey;
  asOf: string | null;
  /** App path relative to the project, for example "/rank-tracking/abc". */
  path: string;
  cta: string;
};

export type BriefWin = {
  id: string;
  title: string;
  evidence: string;
  source: BriefSourceKey;
};

export type ProjectBrief = {
  actions: BriefAction[];
  wins: BriefWin[];
  coverage: BriefCoverage[];
};

export type BriefRankMover = {
  configId: string;
  keyword: string;
  device: "desktop" | "mobile";
  position: number | null;
  previousPosition: number | null;
  searchVolume: number | null;
};

export type BriefInput = {
  now: Date;
  /** Latest real Maps grid scan per campaign; invented examples excluded. */
  maps: BriefMapsCampaign[];
  rank: {
    trackedKeywords: number;
    lastCheckedAt: string | null;
    movers: BriefRankMover[];
  } | null;
  audit: {
    status: "running" | "completed" | "failed";
    startedAt: string;
    pagesCrawled: number;
    criticalIssues: { issueType: string; title: string; pages: number }[];
  } | null;
  backlinks: {
    capturedAt: string;
    referringDomains: number | null;
    newReferringDomains: number | null;
    lostReferringDomains: number | null;
  } | null;
  /** Why Search Console is absent when `searchConsole` is null, e.g. "Not
   *  connected" or a connected property whose data did not load. */
  searchConsoleMissing?: string;
  /** null = no usable Search Console data; see `searchConsoleMissing`. */
  searchConsole: {
    endDate: string;
    clicks: number;
    prevClicks: number;
    strikingDistance: {
      query: string;
      page: string;
      clicks: number;
      impressions: number;
      position: number;
    }[];
  } | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_AFTER_DAYS = {
  rankings: 8,
  searchConsole: 6,
  audit: 31,
  backlinks: 31,
  // Weekly scans plus a week of grace.
  maps: 15,
};
const PRIORITY_WEIGHT: Record<BriefPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};
const MAX_ACTIONS = 8;
const MAX_STRIKING = 3;
const MAX_RANK_DROPS = 3;
/** Estimated clicks per 28 days that make a click-sized action urgent. */
const HIGH_CLICKS = 100;

/**
 * Organic click-through rate by position, used only to size an opportunity.
 * Rounded from public CTR studies (Advanced Web Ranking, 2024 to 2025 desktop
 * and mobile blend). It is an estimate, labelled as one in the UI.
 */
const CTR_BY_POSITION = [
  0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018,
];

function expectedCtr(position: number): number {
  const index = Math.max(1, Math.round(position)) - 1;
  return CTR_BY_POSITION[index] ?? 0.01;
}

/** Extra clicks over the same period if this query's page reached position 3. */
export function clicksIfTop3(row: {
  clicks: number;
  impressions: number;
}): number {
  return Math.max(0, Math.round(row.impressions * expectedCtr(3) - row.clicks));
}

function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return Math.floor((now.getTime() - ms) / DAY_MS);
}

function coverageFor(
  now: Date,
  {
    source,
    label,
    asOf,
    present,
    detail,
    missingDetail,
  }: {
    source: BriefSourceKey;
    label: string;
    asOf: string | null;
    present: boolean;
    detail: string;
    missingDetail: string;
  },
): BriefCoverage {
  if (!present) {
    return {
      source,
      label,
      state: "missing",
      asOf: null,
      detail: missingDetail,
    };
  }
  const age = daysSince(asOf, now);
  const stale = age === null || age > STALE_AFTER_DAYS[source];
  return { source, label, state: stale ? "stale" : "fresh", asOf, detail };
}

function formatPosition(position: number | null): string {
  return position === null ? "not in results" : `#${Math.round(position)}`;
}

function rankDropActions(input: BriefInput): BriefAction[] {
  if (!input.rank) return [];
  const drops = input.rank.movers
    .flatMap((m) => {
      const before = m.previousPosition;
      if (before === null) return [];
      const after = m.position ?? 101;
      if (after <= before) return [];
      const leftTop10 = before <= 10 && after > 10;
      const leftTop3 = before <= 3 && after > 3;
      return [{ m, before, loss: after - before, leftTop10, leftTop3 }];
    })
    .filter((d) => d.loss >= 3 || d.leftTop10 || d.leftTop3)
    .toSorted(
      (a, b) =>
        Number(b.leftTop3) - Number(a.leftTop3) ||
        Number(b.leftTop10) - Number(a.leftTop10) ||
        (b.m.searchVolume ?? 0) - (a.m.searchVolume ?? 0) ||
        b.loss - a.loss,
    )
    .slice(0, MAX_RANK_DROPS);

  return drops.map(({ m, before, leftTop10, leftTop3 }) => {
    const volume = m.searchVolume;
    const lost =
      volume !== null && m.position !== null
        ? Math.max(
            0,
            Math.round(
              volume * (expectedCtr(before) - expectedCtr(m.position)),
            ),
          )
        : volume !== null
          ? Math.round(volume * expectedCtr(before))
          : null;
    return {
      id: `rank_drop:${m.configId}:${m.keyword}:${m.device}`,
      kind: "rank_drop",
      // Leaving the top 3 or page one is urgent only when it costs real
      // clicks; an unknown volume keeps it urgent rather than hiding it.
      priority:
        (leftTop3 || leftTop10) && (lost === null || lost >= HIGH_CLICKS)
          ? "high"
          : "medium",
      title: `"${m.keyword}" fell from ${formatPosition(before)} to ${formatPosition(m.position)} on ${m.device}`,
      evidence: leftTop3
        ? "It left the top 3, where most clicks go. Check the page and the new results above it."
        : leftTop10
          ? "It left page one. Check what now ranks above it and whether the page changed."
          : "A drop of three or more places since the last check. Look for a new competitor on the results page.",
      clicksAtStake: lost,
      source: "rankings",
      asOf: input.rank?.lastCheckedAt ?? null,
      path: `/rank-tracking/${m.configId}`,
      cta: "Open the tracker",
    } satisfies BriefAction;
  });
}

function strikingActions(input: BriefInput): BriefAction[] {
  const gsc = input.searchConsole;
  if (!gsc) return [];
  return gsc.strikingDistance
    .map((row) => ({ row, gain: clicksIfTop3(row) }))
    .filter((r) => r.gain >= 5)
    .toSorted((a, b) => b.gain - a.gain)
    .slice(0, MAX_STRIKING)
    .map(({ row, gain }) => ({
      id: `striking:${row.query}`,
      kind: "striking_distance",
      priority: gain >= HIGH_CLICKS ? "high" : "medium",
      title: `Lift "${row.query}" from #${row.position.toFixed(1)} toward the top 3`,
      evidence: `${row.impressions.toLocaleString("en-CA")} impressions and ${row.clicks.toLocaleString("en-CA")} ${row.clicks === 1 ? "click" : "clicks"} in 28 days. Improve the ranking page and its internal links.`,
      clicksAtStake: gain,
      source: "searchConsole",
      asOf: gsc.endDate,
      path: "/search-performance",
      cta: "See the query",
    }));
}

function clicksDownActions(input: BriefInput): BriefAction[] {
  const gsc = input.searchConsole;
  if (!gsc || gsc.prevClicks < 20) return [];
  const change = (gsc.clicks - gsc.prevClicks) / gsc.prevClicks;
  if (change > -0.2) return [];
  const drop = Math.round(Math.abs(change) * 100);
  return [
    {
      id: "clicks_down",
      kind: "clicks_down",
      priority:
        change <= -0.35 || gsc.prevClicks - gsc.clicks >= HIGH_CLICKS
          ? "high"
          : "medium",
      title: `Search clicks are down ${drop}% compared with the previous 28 days`,
      evidence: `${gsc.clicks.toLocaleString("en-CA")} clicks against ${gsc.prevClicks.toLocaleString("en-CA")}. Find the pages and queries that lost the most.`,
      clicksAtStake: gsc.prevClicks - gsc.clicks,
      source: "searchConsole",
      asOf: gsc.endDate,
      path: "/search-performance",
      cta: "Compare periods",
    },
  ];
}

function auditActions(input: BriefInput): BriefAction[] {
  const audit = input.audit;
  if (!audit || audit.status !== "completed") return [];
  return audit.criticalIssues.slice(0, 2).map((issue) => ({
    id: `audit:${issue.issueType}`,
    kind: "audit_critical",
    priority: "high",
    title: `Fix "${issue.title}" on ${issue.pages.toLocaleString("en-CA")} ${issue.pages === 1 ? "page" : "pages"}`,
    evidence: `A critical issue from the site audit of ${audit.pagesCrawled.toLocaleString("en-CA")} pages.`,
    clicksAtStake: null,
    source: "audit",
    asOf: audit.startedAt,
    path: "/audit",
    cta: "See affected pages",
  }));
}

function backlinkActions(input: BriefInput): BriefAction[] {
  const links = input.backlinks;
  if (!links) return [];
  const lost = links.lostReferringDomains;
  const gained = links.newReferringDomains;
  if (lost === null || gained === null || lost <= gained || lost < 3) return [];
  return [
    {
      id: "links_lost",
      kind: "links_lost",
      priority: lost - gained >= 10 ? "high" : "medium",
      title: `Lost ${lost.toLocaleString("en-CA")} linking sites, gained ${gained.toLocaleString("en-CA")}`,
      evidence:
        "More sites stopped linking than started. Check the lost ones for removed pages or broken links you can recover.",
      clicksAtStake: null,
      source: "backlinks",
      asOf: links.capturedAt,
      path: "/backlinks",
      cta: "Review links",
    },
  ];
}

function rankWins(input: BriefInput): BriefWin[] {
  if (!input.rank) return [];
  return input.rank.movers
    .flatMap((m) =>
      m.position === null
        ? []
        : [{ m, gain: (m.previousPosition ?? 101) - m.position }],
    )
    .filter((w) => w.gain >= 3)
    .toSorted((a, b) => b.gain - a.gain)
    .slice(0, 3)
    .map(({ m }) => ({
      id: `rank_win:${m.configId}:${m.keyword}:${m.device}`,
      title: `"${m.keyword}" rose to ${formatPosition(m.position)} on ${m.device}`,
      evidence: `From ${formatPosition(m.previousPosition)}.`,
      source: "rankings" as const,
    }));
}

function actionScore(action: BriefAction): number {
  return PRIORITY_WEIGHT[action.priority] * 1000 + (action.clicksAtStake ?? 0);
}

export function buildProjectBrief(input: BriefInput): ProjectBrief {
  const actions = [
    ...rankDropActions(input),
    ...clicksDownActions(input),
    ...strikingActions(input),
    ...auditActions(input),
    ...backlinkActions(input),
    ...mapsActions(input.maps),
  ]
    .toSorted((a, b) => actionScore(b) - actionScore(a))
    .slice(0, MAX_ACTIONS);

  const { now } = input;
  const coverage: BriefCoverage[] = [
    coverageFor(now, {
      source: "rankings",
      label: "Rankings",
      asOf: input.rank?.lastCheckedAt ?? null,
      present:
        input.rank !== null &&
        input.rank.trackedKeywords > 0 &&
        input.rank.lastCheckedAt !== null,
      detail: `${input.rank?.trackedKeywords ?? 0} keywords tracked`,
      missingDetail: input.rank?.trackedKeywords
        ? `${input.rank.trackedKeywords} keywords tracked, no finished check`
        : "No keywords tracked",
    }),
    coverageFor(now, {
      source: "searchConsole",
      label: "Search Console",
      asOf: input.searchConsole?.endDate ?? null,
      present: input.searchConsole !== null,
      detail: "Last 28 days",
      missingDetail: input.searchConsoleMissing ?? "Not connected",
    }),
    coverageFor(now, {
      source: "audit",
      label: "Site audit",
      asOf: input.audit?.startedAt ?? null,
      present: input.audit !== null && input.audit.status === "completed",
      detail: `${input.audit?.pagesCrawled ?? 0} pages crawled`,
      missingDetail:
        input.audit?.status === "running"
          ? "Audit running"
          : "No finished audit",
    }),
    coverageFor(now, {
      source: "backlinks",
      label: "Backlinks",
      asOf: input.backlinks?.capturedAt ?? null,
      present: input.backlinks !== null,
      detail:
        input.backlinks?.referringDomains != null
          ? `${input.backlinks.referringDomains.toLocaleString("en-CA")} linking sites`
          : "Snapshot saved",
      missingDetail: "No snapshot yet",
    }),
    coverageFor(now, {
      source: "maps",
      label: "Maps grid",
      // The oldest campaign decides freshness, so one stale grid shows.
      asOf:
        input.maps
          .map((c) => c.latest.observedAt)
          .toSorted((a, b) => (a ?? "").localeCompare(b ?? ""))[0] ?? null,
      present: input.maps.length > 0,
      detail: input.maps
        .map((c) => `"${c.query}" ${pct(c.latest.top3Share)} in the top 3`)
        .join(", "),
      missingDetail: "No real grid scan yet",
    }),
  ];

  return {
    actions,
    wins: [...rankWins(input), ...mapsWins(input.maps)],
    coverage,
  };
}
