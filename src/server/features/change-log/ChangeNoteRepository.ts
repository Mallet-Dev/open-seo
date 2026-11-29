import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { projectChangeNotes } from "@/db/schema";
import type { ChangeNoteKind } from "@/types/schemas/changeNotes";
import type { ContextAuthor } from "@/types/schemas/projectContext";

// A project keeps a short, hand-written log, so one bounded read serves the
// overview card, the charts and the MCP tool.
const MAX_NOTES = 200;

async function list(projectId: string, sinceDay?: string) {
  return db
    .select({
      id: projectChangeNotes.id,
      occurredOn: projectChangeNotes.occurredOn,
      kind: projectChangeNotes.kind,
      note: projectChangeNotes.note,
      createdBy: projectChangeNotes.createdBy,
    })
    .from(projectChangeNotes)
    .where(
      and(
        eq(projectChangeNotes.projectId, projectId),
        sinceDay ? gte(projectChangeNotes.occurredOn, sinceDay) : undefined,
      ),
    )
    .orderBy(
      desc(projectChangeNotes.occurredOn),
      desc(projectChangeNotes.createdAt),
    )
    .limit(MAX_NOTES);
}

async function add(params: {
  projectId: string;
  occurredOn: string;
  kind: ChangeNoteKind;
  note: string;
  createdBy: ContextAuthor;
}) {
  await db.insert(projectChangeNotes).values({
    id: crypto.randomUUID(),
    // Stamped here because the two dialects' defaults format differently and
    // this column is a sort key.
    createdAt: new Date().toISOString(),
    ...params,
  });
}

async function remove(projectId: string, id: string) {
  await db
    .delete(projectChangeNotes)
    .where(
      and(
        eq(projectChangeNotes.projectId, projectId),
        eq(projectChangeNotes.id, id),
      ),
    );
}

export const ChangeNoteRepository = { list, add, remove };
