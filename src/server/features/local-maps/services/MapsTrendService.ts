import { mapsBusinessSchema } from "@/shared/local-maps";
import {
  mapsScanPoint,
  mapsTrendKey,
  type MapsScanPoint,
} from "@/shared/maps-metrics";
import {
  MapsRepository as repository,
  type MapsScope,
} from "../repositories/MapsRepository";
import { MapsService } from "./MapsService";

// Enough for a quarter of weekly scans; each read re-verifies its evidence.
const TREND_LIMIT = 12;

type MapsTrend = {
  campaignId: string;
  name: string;
  provenance: "invented" | "collected" | null;
  /** Oldest first. */
  scans: MapsScanPoint[];
};

/** Headline numbers for the most recent scans of one campaign. A scan joins
 *  the line before it only when its query, depth, zoom, device and grid
 *  match; otherwise `comparable` is false and the change is not measured. */
async function trend(scope: MapsScope, campaignId: string): Promise<MapsTrend> {
  const campaign = await repository.campaign(scope, campaignId);
  const history = await MapsService.history(scope, campaignId);
  const business = mapsBusinessSchema.parse({
    kind: campaign?.identityKind,
    value: campaign?.identityValue,
  });
  const name = campaign?.name ?? "";
  const recent = history.slice(0, TREND_LIMIT).toReversed();
  const runs = await Promise.all(
    recent.map((item) => MapsService.read(scope, item.id)),
  );
  const scans = runs.map((run, index) => ({
    ...mapsScanPoint(run, business, name, recent[index].observedTo),
    comparable:
      index > 0 && mapsTrendKey(runs[index - 1]) === mapsTrendKey(run),
  }));
  return {
    campaignId,
    name,
    provenance: runs.at(-1)?.provenance ?? null,
    scans,
  };
}

/** Latest collected campaign trend per project, for the overview brief.
 *  Invented examples never reach the brief. */
async function latestCollected(scope: MapsScope): Promise<MapsTrend[]> {
  const campaigns = await repository.list(scope);
  const trends = await Promise.all(
    campaigns.map((campaign) => trend(scope, campaign.id)),
  );
  return trends.filter(
    (item) => item.provenance === "collected" && item.scans.length > 0,
  );
}

export const MapsTrendService = { trend, latestCollected };
