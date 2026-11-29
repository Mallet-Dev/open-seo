import { z } from "zod";

export const changeNoteKinds = ["site", "google", "other"] as const;
export type ChangeNoteKind = (typeof changeNoteKinds)[number];

export const changeNoteKindLabels: Record<ChangeNoteKind, string> = {
  site: "Site change",
  google: "Google change",
  other: "Other",
};

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const changeNoteFieldsSchema = z.object({
  occurredOn: day,
  kind: z.enum(changeNoteKinds),
  note: z.string().trim().min(1).max(280),
});

export const listChangeNotesSchema = z.object({
  projectId: z.string().min(1),
});

export const addChangeNoteSchema = changeNoteFieldsSchema.extend({
  projectId: z.string().min(1),
});

export const deleteChangeNoteSchema = z.object({
  projectId: z.string().min(1),
  id: z.string().min(1),
});
