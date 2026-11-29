import { createServerFn } from "@tanstack/react-start";
import { ChangeNoteRepository } from "@/server/features/change-log/ChangeNoteRepository";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  addChangeNoteSchema,
  deleteChangeNoteSchema,
  listChangeNotesSchema,
} from "@/types/schemas/changeNotes";

export const listChangeNotes = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(listChangeNotesSchema)
  .handler(async ({ context }) => ChangeNoteRepository.list(context.projectId));

export const addChangeNote = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(addChangeNoteSchema)
  .handler(async ({ data, context }) =>
    ChangeNoteRepository.add({
      projectId: context.projectId,
      occurredOn: data.occurredOn,
      kind: data.kind,
      note: data.note,
      createdBy: "user",
    }),
  );

export const deleteChangeNote = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(deleteChangeNoteSchema)
  .handler(async ({ data, context }) =>
    ChangeNoteRepository.remove(context.projectId, data.id),
  );
