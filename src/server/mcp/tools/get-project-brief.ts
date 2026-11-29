import { z } from "zod";
import { DashboardService } from "@/server/features/dashboard/services/DashboardService";
import { GscConnectionRepository } from "@/server/features/gsc/repositories/GscConnectionRepository";
import { getSearchPerformanceOverview } from "@/server/features/gsc/searchPerformanceOverview";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import {
  looseObjectOutputSchema,
  optionalMetaOutputSchema,
} from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { buildProjectBrief } from "@/shared/project-brief";
import { toBriefInput } from "@/shared/project-brief-input";

const inputSchema = { projectId: projectIdSchema } as const;

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

/** Search Console data plus the reason it is missing, so the brief can tell
 *  "not connected" from "connected but unreadable". A Google outage or rate
 *  limit must not hide the rest of the brief. */
async function loadSearchConsole(projectId: string) {
  const connection = await GscConnectionRepository.getByProjectId(projectId);
  if (!connection) return { report: null, missing: "Not connected" };
  const unreadable =
    "Connected, but no data came back. Reconnect it in settings.";
  try {
    const report = await getSearchPerformanceOverview(projectId, {
      dateRange: "last_28_days",
    });
    return { report, missing: unreadable };
  } catch {
    return { report: null, missing: unreadable };
  }
}

/** The brief as the overview shows it. Shared with `get_what_changed`. */
export async function loadProjectBrief(
  projectId: string,
  organizationId: string,
  domain: string | null,
) {
  const [overview, searchConsole] = await Promise.all([
    DashboardService.getOverview({ projectId, organizationId, domain }),
    loadSearchConsole(projectId),
  ]);
  return buildProjectBrief(
    toBriefInput(
      overview,
      searchConsole.report,
      new Date(),
      searchConsole.missing,
    ),
  );
}

export const getProjectBriefTool = {
  name: "get_project_brief",
  config: {
    title: "Get project brief",
    description:
      "Start here for 'what should I work on?'. Returns the same ranked 'This week' list the project overview shows: rank drops, near-page-one Search Console queries, click declines, critical audit issues and lost referring domains, each with evidence, source, date, estimated clicks at stake (an estimate from typical click rates by position, not a forecast) and the app path to act on it. `coverage` says which sources are fresh, stale or missing; a missing source means unknown, not zero. Built only from stored data and the last 28 days of Search Console. Read-only; uses no credits.",
    inputSchema,
    outputSchema: z
      .object({
        actions: z.array(looseObjectOutputSchema),
        wins: z.array(looseObjectOutputSchema),
        coverage: z.array(looseObjectOutputSchema),
        ...optionalMetaOutputSchema,
      })
      .passthrough(),
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(async (args: Args, context) => {
    const brief = await loadProjectBrief(
      args.projectId,
      context.auth.organizationId,
      context.project.domain,
    );
    const text = [
      brief.actions.length === 0
        ? "No actions in the data available."
        : `Actions (${brief.actions.length}, highest priority first):`,
      ...brief.actions.map(
        (a, i) =>
          `${i + 1}. [${a.priority}] ${a.title}. ${a.evidence}${a.clicksAtStake ? ` Est. clicks at stake: ${a.clicksAtStake}/28 days.` : ""} Source: ${a.source}, as of ${a.asOf ?? "unknown"}. Open: /p/${args.projectId}${a.path}`,
      ),
      brief.wins.length > 0 ? "Wins:" : null,
      ...brief.wins.map((w) => `- ${w.title}. ${w.evidence}`),
      "Coverage:",
      ...brief.coverage.map(
        (c) =>
          `- ${c.label}: ${c.state}${c.asOf ? ` (${c.asOf})` : ""}. ${c.detail}`,
      ),
    ]
      .filter((line): line is string => line !== null)
      .join("\n");
    return mcpResponse({
      text,
      meta: buildProjectMeta(context, args.projectId, `/p/${args.projectId}`),
      structuredContent: brief,
    });
  }),
};
