import { z } from "zod";
import { isSupportedLanguageCode } from "./keyword-locations";
import { mapsBusinessSchema } from "./local-maps";

export const reviewTaskRequestSchema = z
  .object({
    business: mapsBusinessSchema,
    locationCode: z.number().int().positive(),
    languageCode: z
      .string()
      .trim()
      .refine(isSupportedLanguageCode, {
        message: "Unsupported language code",
      }),
    depth: z.number().int().min(10).max(200).default(20),
    sortBy: z
      .enum(["newest", "highest_rating", "lowest_rating", "relevant"])
      .default("newest"),
    includeOtherSources: z.boolean().default(false),
  })
  .strict()
  .transform((request) => ({
    ...request,
    // Extended reviews ignores sorting; retain only its effective request.
    sortBy: request.includeOtherSources
      ? ("relevant" as const)
      : request.sortBy,
  }));
export type ReviewTaskRequest = z.infer<typeof reviewTaskRequestSchema>;
export const reviewTaskStates = [
  "prepared",
  "submitting",
  "queued",
  "unknown",
] as const;
