import type { BriefAction, BriefWin } from "@/shared/project-brief";

/** One campaign's latest real Maps scan, and the comparable scan before it. */
export type BriefMapsScan = {
  observedAt: string | null;
  successful: number;
  top3: number;
  top3Share: number | null;
  arp: number | null;
  atrp: number | null;
  notFoundScore: number;
  bestRival: { name: string; top3: number; top3Share: number | null } | null;
};

export type BriefMapsCampaign = {
  campaignId: string;
  name: string;
  query: string;
  latest: BriefMapsScan;
  previous: BriefMapsScan | null;
};

/** A move of ten points of map-pack share is a real change on a 5 x 5 grid
 *  (between two and three points), not noise from one cell. */
const SHARE_CHANGE = 0.1;
const URGENT_SHARE_DROP = 0.25;
const RIVAL_LEAD_POINTS = 3;

export function pct(share: number | null): string {
  return share === null ? "unknown" : `${Math.round(share * 100)}%`;
}

function scanLine(scan: BriefMapsScan): string {
  const atrp =
    scan.atrp === null
      ? ""
      : `, average total rank ${scan.atrp.toFixed(1)} (not found counts as ${scan.notFoundScore})`;
  return `In the top 3 at ${scan.top3} of ${scan.successful} points${scan.arp === null ? "" : `, average rank where found ${scan.arp.toFixed(1)}`}${atrp}.`;
}

function mapsPath(campaignId: string) {
  return `/maps?campaignId=${campaignId}&mapsView=map`;
}

export function mapsActions(campaigns: BriefMapsCampaign[]): BriefAction[] {
  return campaigns.flatMap((c): BriefAction[] => {
    const { latest, previous } = c;
    const actions: BriefAction[] = [];
    const drop =
      previous?.top3Share != null && latest.top3Share !== null
        ? previous.top3Share - latest.top3Share
        : null;
    if (previous && drop !== null && drop >= SHARE_CHANGE)
      actions.push({
        id: `maps_share_down:${c.campaignId}`,
        kind: "maps_share_down",
        priority:
          drop >= URGENT_SHARE_DROP || (latest.top3 === 0 && previous.top3 > 0)
            ? "high"
            : "medium",
        title: `Map pack share for "${c.query}" fell from ${pct(previous.top3Share)} to ${pct(latest.top3Share)}`,
        evidence: `${scanLine(latest)} Open the grid to see which areas you lost and who took them.`,
        clicksAtStake: null,
        source: "maps",
        asOf: latest.observedAt,
        path: mapsPath(c.campaignId),
        cta: "Open the grid",
      });
    const rival = latest.bestRival;
    if (rival && rival.top3 - latest.top3 >= RIVAL_LEAD_POINTS)
      actions.push({
        id: `maps_rival_ahead:${c.campaignId}`,
        kind: "maps_rival_ahead",
        priority: "medium",
        title: `${rival.name} is in the map pack at ${rival.top3} points for "${c.query}", you at ${latest.top3}`,
        evidence: `Same scan, ${latest.successful} points. Compare their categories, review count and distance to the points where they lead.`,
        clicksAtStake: null,
        source: "maps",
        asOf: latest.observedAt,
        path: mapsPath(c.campaignId),
        cta: "Compare on the grid",
      });
    return actions;
  });
}

export function mapsWins(campaigns: BriefMapsCampaign[]): BriefWin[] {
  return campaigns.flatMap(({ campaignId, query, latest, previous }) =>
    previous?.top3Share != null &&
    latest.top3Share !== null &&
    latest.top3Share - previous.top3Share >= SHARE_CHANGE
      ? [
          {
            id: `maps_share_up:${campaignId}`,
            title: `Map pack share for "${query}" rose to ${pct(latest.top3Share)}`,
            evidence: `From ${pct(previous.top3Share)} on the same grid.`,
            source: "maps" as const,
          },
        ]
      : [],
  );
}
