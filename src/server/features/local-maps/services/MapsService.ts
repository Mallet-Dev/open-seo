import { z } from "zod";
import { AppError } from "@/server/lib/errors";
import {
  mapsBusinessSchema,
  mapsRunSchema,
  type MapsRun,
} from "@/shared/local-maps";
import {
  MapsRepository as repository,
  type MapsScope,
} from "../repositories/MapsRepository";

export const mapsCampaignInputSchema = z
  .object({
    id: z.uuid(),
    name: z.string().trim().min(1).max(200),
    business: mapsBusinessSchema,
  })
  .strict();
export const mapsSaveInputSchema = z
  .object({ campaignId: z.uuid(), run: mapsRunSchema })
  .strict();
async function requireCampaign(scope: MapsScope, id: string) {
  const campaign = await repository.campaign(scope, id);
  if (!campaign)
    throw new AppError("NOT_FOUND", "Maps campaign not found in this project");
  return campaign;
}
async function create(
  scope: MapsScope,
  raw: z.infer<typeof mapsCampaignInputSchema>,
) {
  const input = mapsCampaignInputSchema.parse(raw);
  const existing = await repository.campaign(scope, input.id);
  if (existing) {
    if (
      existing.name !== input.name ||
      existing.identityKind !== input.business.kind ||
      existing.identityValue !== input.business.value
    )
      throw new AppError(
        "CONFLICT",
        "Campaign ID already has different settings",
      );
    return existing;
  }
  await repository.create(scope, input.id, input.name, input.business);
  return requireCampaign(scope, input.id);
}
async function save(
  scope: MapsScope,
  raw: z.infer<typeof mapsSaveInputSchema>,
) {
  const input = mapsSaveInputSchema.parse(raw);
  await requireCampaign(scope, input.campaignId);
  // Collection has a separate metering and approval path. This local import
  // boundary cannot relabel an invented dataset as a collected observation.
  if (input.run.provenance !== "invented")
    throw new AppError(
      "VALIDATION_ERROR",
      "Only invented-data imports are enabled",
    );
  const hash = [
    ...new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(input)),
      ),
    ),
  ]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  const checkSaved = async () => {
    const existing = await repository.read(scope, input.run.id);
    if (!existing) return false;
    if (
      existing.saved.campaignId !== input.campaignId ||
      existing.saved.payloadHash !== hash
    )
      throw new AppError("CONFLICT", "Run ID already has different evidence");
    return true;
  };
  if (await checkSaved()) return { id: input.run.id };
  try {
    await repository.save(input.campaignId, input.run, hash);
  } catch (error) {
    if (!(await checkSaved())) throw error;
  }
  return { id: input.run.id };
}
async function history(scope: MapsScope, campaignId: string) {
  await requireCampaign(scope, campaignId);
  return (await repository.history(scope, campaignId))
    .map(({ run, observedFrom, observedTo }) => ({
      ...run,
      observedFrom,
      observedTo,
    }))
    .toSorted(
      (a, b) =>
        (b.observedFrom ?? "").localeCompare(a.observedFrom ?? "") ||
        b.createdAt.localeCompare(a.createdAt) ||
        b.id.localeCompare(a.id),
    );
}
async function read(scope: MapsScope, id: string): Promise<MapsRun> {
  const data = await repository.read(scope, id);
  if (!data)
    throw new AppError("NOT_FOUND", "Maps run not found in this project");
  const { saved, observations, evidence } = data;
  return mapsRunSchema.parse({
    id: saved.id,
    provenance: saved.provenance,
    spec: {
      query: saved.query,
      languageCode: saved.languageCode,
      source: saved.source,
      searchType: saved.searchType,
      device: saved.device,
      depth: saved.depth,
      zoom: saved.zoom,
      rankBasis: saved.rankBasis,
      points: observations.map((point) => ({
        row: point.row,
        col: point.col,
        latitude: point.latitude,
        longitude: point.longitude,
      })),
    },
    points: observations.map((point) => {
      if (point.status === "success")
        return {
          status: point.status,
          observedAt: point.observedAt,
          coverage: point.coverage,
          results: evidence
            .filter((item) => item.pointId === point.id)
            .map(({ result }) => ({
              title: result.title,
              cid: result.cid,
              placeId: result.placeId,
              rank: result.rank,
            })),
        };
      if (point.status === "failed")
        return { status: point.status, message: point.message };
      if (point.status === "excluded")
        return { status: point.status, reason: point.message };
      return { status: point.status };
    }),
  });
}
export const MapsService = {
  list: repository.list,
  create,
  save,
  history,
  read,
};
