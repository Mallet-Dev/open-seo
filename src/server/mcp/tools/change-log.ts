import { z } from "zod";
import { ChangeNoteRepository } from "@/server/features/change-log/ChangeNoteRepository";
import { buildProjectMeta } from "@/server/mcp/context";
import { mcpResponse } from "@/server/mcp/formatters";
import {
  looseObjectOutputSchema,
  optionalMetaOutputSchema,
} from "@/server/mcp/output-schemas";
import { withMcpProjectAuth } from "@/server/mcp/project-auth";
import { projectIdSchema } from "@/server/mcp/schemas";
import { loadProjectBrief } from "@/server/mcp/tools/get-project-brief";
import {
  changeNoteFieldsSchema,
  changeNoteKindLabels,
} from "@/types/schemas/changeNotes";

const whatChangedInput = {
  projectId: projectIdSchema,
  days: z
    .number()
    .int()
    .min(1)
    .max(365)
    .default(28)
    .describe("How far back to return change notes. Default 28."),
} as const;

// Brief actions that report a change. The rest (near-page-one queries, audit
// issues, a rival ahead on Maps) are standing opportunities, not movements.
const DECLINES: ReadonlySet<string> = new Set([
  "rank_drop",
  "clicks_down",
  "links_lost",
  "maps_share_down",
]);

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

export const getWhatChangedTool = {
  name: "get_what_changed",
  config: {
    title: "Get what changed",
    description:
      "Use for 'what changed?' or 'why did this move?'. Returns two lists side by side: `movements`, the changes found in stored data (rank drops and gains, Search Console click declines, lost referring domains, Maps share changes), and `notes`, the dated change log people and agents keep (site edits, Google updates, other events). A note near a movement is a possible cause, not proof. `coverage` says which sources are fresh, stale or missing; missing means unknown, not unchanged. For standing opportunities and audit issues use `get_project_brief`. Read-only; uses no credits.",
    inputSchema: whatChangedInput,
    outputSchema: z
      .object({
        movements: z.array(looseObjectOutputSchema),
        notes: z.array(looseObjectOutputSchema),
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
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof whatChangedInput>>, context) => {
      const [brief, notes] = await Promise.all([
        loadProjectBrief(
          args.projectId,
          context.auth.organizationId,
          context.project.domain,
        ),
        ChangeNoteRepository.list(args.projectId, daysAgo(args.days)),
      ]);
      const movements = [
        ...brief.actions
          .filter((a) => DECLINES.has(a.kind))
          .map((a) => ({
            direction: "down" as const,
            kind: a.kind,
            title: a.title,
            evidence: a.evidence,
            source: a.source,
            asOf: a.asOf,
          })),
        ...brief.wins.map((w) => ({
          direction: "up" as const,
          kind: "win",
          title: w.title,
          evidence: w.evidence,
          source: w.source,
          asOf: null,
        })),
      ];
      const text = [
        movements.length === 0
          ? "No movements in the data available."
          : `Movements (${movements.length}):`,
        ...movements.map(
          (m) =>
            `- [${m.direction}] ${m.title}. ${m.evidence} Source: ${m.source}${m.asOf ? `, as of ${m.asOf}` : ""}.`,
        ),
        notes.length === 0
          ? `No change notes in the last ${args.days} days.`
          : `Change notes, last ${args.days} days (${notes.length}):`,
        ...notes.map(
          (n) => `- ${n.occurredOn} ${changeNoteKindLabels[n.kind]}: ${n.note}`,
        ),
        "Coverage:",
        ...brief.coverage.map(
          (c) =>
            `- ${c.label}: ${c.state}${c.asOf ? ` (${c.asOf})` : ""}. ${c.detail}`,
        ),
      ].join("\n");
      return mcpResponse({
        text,
        meta: buildProjectMeta(context, args.projectId, `/p/${args.projectId}`),
        structuredContent: { movements, notes, coverage: brief.coverage },
      });
    },
  ),
};

const addNoteInput = {
  projectId: projectIdSchema,
  occurredOn: changeNoteFieldsSchema.shape.occurredOn.describe(
    "The day the change happened, YYYY-MM-DD.",
  ),
  kind: changeNoteFieldsSchema.shape.kind.describe(
    "site = a change to the website or profile; google = a Google update; other = anything else (ads, press, season).",
  ),
  note: changeNoteFieldsSchema.shape.note.describe(
    "One plain sentence, 280 characters at most.",
  ),
} as const;

export const addChangeNoteTool = {
  name: "add_change_note",
  config: {
    title: "Add change note",
    description:
      "Adds one dated note to the project's change log, for example after you edit a page or learn of a Google update. The note shows on the ranking charts and in `get_what_changed`. Record only things that happened; confirm with the user when unsure. Uses no credits.",
    inputSchema: addNoteInput,
    outputSchema: z
      .object({ added: z.boolean(), ...optionalMetaOutputSchema })
      .passthrough(),
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: withMcpProjectAuth(
    async (args: z.infer<z.ZodObject<typeof addNoteInput>>, context) => {
      await ChangeNoteRepository.add({
        projectId: args.projectId,
        occurredOn: args.occurredOn,
        kind: args.kind,
        note: args.note,
        createdBy: "mcp",
      });
      return mcpResponse({
        text: `Added change note for ${args.occurredOn}: ${args.note}`,
        meta: buildProjectMeta(context, args.projectId, `/p/${args.projectId}`),
        structuredContent: { added: true },
      });
    },
  ),
};
