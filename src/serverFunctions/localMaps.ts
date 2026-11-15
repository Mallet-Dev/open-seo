import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  MapsService,
  mapsCampaignInputSchema,
  mapsSaveInputSchema,
} from "@/server/features/local-maps/services/MapsService";
const projectInput = z.object({ projectId: z.string().min(1) });
export const listMapsCampaigns = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput)
  .handler(({ context }) => MapsService.list(context));
export const createMapsCampaign = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ campaign: mapsCampaignInputSchema }))
  .handler(({ context, data }) => MapsService.create(context, data.campaign));
export const saveMapsFixture = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ input: mapsSaveInputSchema }))
  .handler(({ context, data }) => MapsService.save(context, data.input));
export const getMapsHistory = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ campaignId: z.uuid() }))
  .handler(({ context, data }) =>
    MapsService.history(context, data.campaignId),
  );
export const getMapsRun = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(projectInput.extend({ runId: z.uuid() }))
  .handler(({ context, data }) => MapsService.read(context, data.runId));
