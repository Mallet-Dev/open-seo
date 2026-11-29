import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { CardShell } from "@/client/features/dashboard/cardParts";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { addChangeNote, deleteChangeNote } from "@/serverFunctions/changeNotes";
import {
  changeNoteKindLabels,
  changeNoteKinds,
  type ChangeNoteKind,
} from "@/types/schemas/changeNotes";
import { changeNotesKey, useChangeNotes } from "./useChangeNotes";

const today = () => new Date().toLocaleDateString("en-CA");

const formatDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export function ChangeLogCard({ projectId }: { projectId: string }) {
  const client = useQueryClient();
  const notes = useChangeNotes(projectId);
  const [occurredOn, setOccurredOn] = useState(today);
  const [kind, setKind] = useState<ChangeNoteKind>("site");
  const [note, setNote] = useState("");
  const refresh = () =>
    client.invalidateQueries({ queryKey: changeNotesKey(projectId) });
  const add = useMutation({
    mutationFn: () =>
      addChangeNote({ data: { projectId, occurredOn, kind, note } }),
    onSuccess: async () => {
      setNote("");
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteChangeNote({ data: { projectId, id } }),
    onSuccess: refresh,
  });
  const error = add.error ?? remove.error ?? notes.error;

  return (
    <CardShell
      title="Change log"
      stamp="Notes show as orange lines on the ranking charts, and agents read them when asked what changed."
    >
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (note.trim() && !add.isPending) add.mutate();
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-base-content/70">
          Date
          <input
            type="date"
            className="input input-bordered input-sm w-40"
            value={occurredOn}
            max={today()}
            required
            onChange={(event) => setOccurredOn(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-base-content/70">
          Type
          <select
            className="select select-bordered select-sm"
            value={kind}
            onChange={(event) => {
              const next = changeNoteKinds.find(
                (value) => value === event.target.value,
              );
              if (next) setKind(next);
            }}
          >
            {changeNoteKinds.map((value) => (
              <option key={value} value={value}>
                {changeNoteKindLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-base-content/70">
          What changed
          <input
            className="input input-bordered input-sm w-full"
            value={note}
            maxLength={280}
            placeholder="New heated floors page went live"
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!note.trim() || add.isPending}
        >
          {add.isPending ? "Adding…" : "Add note"}
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-error">
          {getStandardErrorMessage(error, "The change log could not be saved.")}
        </p>
      ) : null}
      {notes.data?.length === 0 ? (
        <p className="mt-4 text-sm text-base-content/70">
          No notes yet. Add one when you change the site, start an ad or hear of
          a Google update, so later movements have a likely cause beside them.
        </p>
      ) : null}
      {notes.data && notes.data.length > 0 ? (
        <ul className="mt-4 divide-y divide-base-300">
          {notes.data.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-2 text-sm">
              <span className="w-24 shrink-0 tabular-nums text-base-content/70">
                {formatDay(item.occurredOn)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="mr-2 text-xs font-medium text-base-content/70">
                  {changeNoteKindLabels[item.kind]}
                  {item.createdBy === "user" ? "" : " · added by an agent"}
                </span>
                <span className="break-words">{item.note}</span>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                aria-label={`Delete note: ${item.note}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(item.id)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </CardShell>
  );
}
