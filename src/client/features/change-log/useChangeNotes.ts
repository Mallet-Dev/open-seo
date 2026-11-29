import { useQuery } from "@tanstack/react-query";
import type { ChartMarker } from "@/client/features/rank-tracking/RankTrackingTrendChart";
import { listChangeNotes } from "@/serverFunctions/changeNotes";
import { changeNoteKindLabels } from "@/types/schemas/changeNotes";

export const changeNotesKey = (projectId: string) => ["changeNotes", projectId];

export function useChangeNotes(projectId: string) {
  return useQuery({
    queryKey: changeNotesKey(projectId),
    queryFn: () => listChangeNotes({ data: { projectId } }),
  });
}

/** Change notes as chart markers, placed at noon so a day stamp lands inside
 *  that day's checks in any Canadian time zone. */
export function useChangeNoteMarkers(projectId: string): ChartMarker[] {
  const { data } = useChangeNotes(projectId);
  return (data ?? []).map((note) => ({
    id: note.id,
    at: new Date(`${note.occurredOn}T12:00:00`).getTime(),
    label: `${changeNoteKindLabels[note.kind]}: ${note.note}`,
  }));
}
