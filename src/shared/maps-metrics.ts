import {
  mapsPointRank,
  type MapsBusiness,
  type MapsRun,
} from "@/shared/local-maps";
import { mapsBusinesses } from "@/shared/maps-businesses";

/**
 * Grid metrics in the terms local SEO tools use:
 * - ARP (average rank where found): only points where the business appears.
 * - ATRP (average total rank): every successful point; a point where the
 *   business was not returned counts as depth + 1. That value is a stated
 *   scoring rule, not an observed rank, so it is returned with the result.
 * - Top-3 share: successful points where the business is in the map pack.
 * Failed, pending and excluded points are left out of every denominator.
 */
export type MapsGridMetrics = {
  successful: number;
  found: number;
  top3: number;
  /** 0..1, null when no point succeeded. */
  top3Share: number | null;
  arp: number | null;
  atrp: number | null;
  notFoundScore: number;
};

export function mapsGridMetrics(
  run: MapsRun,
  business: MapsBusiness,
): MapsGridMetrics {
  const notFoundScore = run.spec.depth + 1;
  let successful = 0;
  let total = 0;
  const ranks: number[] = [];
  for (const point of run.points) {
    if (point.status !== "success") continue;
    successful++;
    const rank = mapsPointRank(point, business);
    if (rank !== null) ranks.push(rank);
    total += rank ?? notFoundScore;
  }
  const top3 = ranks.filter((rank) => rank <= 3).length;
  return {
    successful,
    found: ranks.length,
    top3,
    top3Share: successful ? top3 / successful : null,
    arp: ranks.length
      ? ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length
      : null,
    atrp: successful ? total / successful : null,
    notFoundScore,
  };
}

export type MapsRival = MapsGridMetrics & {
  key: string;
  name: string;
  /** No title was returned, so `name` is a placeholder and the identity
   *  is the only way to tell this business apart. */
  nameMissing: boolean;
  identity: MapsBusiness;
  tracked: boolean;
};

const NO_NAME = "Business name unavailable";

/** Every business returned in the scan, ranked the way a searcher sees the
 *  area: most map-pack points first, then most points found, then better
 *  average. The tracked business is always included, even if not returned. */
export function mapsRivals(
  run: MapsRun,
  business: MapsBusiness,
  name: string,
): MapsRival[] {
  const { businesses, trackedAliases } = mapsBusinesses(run, business, name);
  return [...businesses]
    .map(([key, value]) => ({
      key,
      name: value.name === value.identity.value ? NO_NAME : value.name,
      nameMissing: value.name === value.identity.value,
      identity: value.identity,
      tracked: trackedAliases.has(key),
      ...mapsGridMetrics(run, value.identity),
    }))
    .filter((rival) => rival.tracked || rival.found > 0)
    .toSorted(
      (a, b) =>
        b.top3 - a.top3 ||
        b.found - a.found ||
        (a.arp ?? Infinity) - (b.arp ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
}

/** One scan's headline numbers for the trend line and the overview brief. */
export type MapsScanPoint = MapsGridMetrics & {
  runId: string;
  observedAt: string | null;
  query: string;
  /** Same query, depth, zoom, device and grid as the scan before it. */
  comparable: boolean;
  bestRival: { name: string; top3: number; top3Share: number | null } | null;
};

export function mapsScanPoint(
  run: MapsRun,
  business: MapsBusiness,
  name: string,
  observedAt: string | null,
): Omit<MapsScanPoint, "comparable"> {
  const rivals = mapsRivals(run, business, name);
  const best = rivals.find((rival) => !rival.tracked) ?? null;
  return {
    runId: run.id,
    observedAt,
    query: run.spec.query,
    ...mapsGridMetrics(run, business),
    bestRival: best
      ? { name: best.name, top3: best.top3, top3Share: best.top3Share }
      : null,
  };
}

/** Settings that must match for two scans to sit on one trend line. */
export function mapsTrendKey(run: MapsRun): string {
  const { points, ...spec } = run.spec;
  return JSON.stringify([
    spec.query,
    spec.languageCode,
    spec.device,
    spec.depth,
    spec.zoom,
    spec.rankBasis,
    points
      .map(
        (point) =>
          `${point.row}:${point.col}:${point.latitude}:${point.longitude}`,
      )
      .toSorted(),
  ]);
}
