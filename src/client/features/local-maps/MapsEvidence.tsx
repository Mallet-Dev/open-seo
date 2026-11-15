import { Check, MapPin } from "lucide-react";
import type { MapsBusiness, MapsRun } from "@/shared/local-maps";
import { pointLabel } from "./mapsPointLabel";

export function MapsEvidence({
  run,
  active,
  view,
}: {
  run: MapsRun;
  active: number;
  view: MapsBusiness;
}) {
  const observation = run.points[active];
  const coordinate = run.spec.points[active];
  return (
    <aside
      className="maps-evidence"
      aria-label="Selected point evidence"
      aria-live="polite"
    >
      <header
        key={`${run.id}:${active}:${view.kind}:${view.value}`}
        className="maps-evidence-header"
      >
        <div className="maps-point-caption">
          <MapPin size={16} aria-hidden="true" />
          Point {coordinate.row + 1}.{coordinate.col + 1}
        </div>
        <h2>{pointLabel(run, active, view)}</h2>
        <p>
          {coordinate.latitude.toFixed(5)}, {coordinate.longitude.toFixed(5)}
        </p>
      </header>
      {observation.status === "success" ? (
        <>
          <div className="maps-evidence-context">
            <span>
              {observation.results.length} returned · {observation.coverage}
            </span>
            <time dateTime={observation.observedAt}>
              {new Date(observation.observedAt).toLocaleString("en-CA", {
                timeZone: "UTC",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}{" "}
              UTC
            </time>
          </div>
          <ol className="maps-results">
            {observation.results
              .toSorted((a, b) => a.rank - b.rank)
              .map((result) => {
                const isSelected =
                  (view.kind === "cid" ? result.cid : result.placeId) ===
                  view.value;
                return (
                  <li
                    key={result.rank}
                    className={isSelected ? "is-target" : ""}
                  >
                    <span className="maps-result-rank">{result.rank}</span>
                    <div>
                      <strong>{result.title}</strong>
                      <span>
                        {result.cid
                          ? `CID ${result.cid}`
                          : result.placeId
                            ? `Place ${result.placeId}`
                            : "Identity unavailable"}
                      </span>
                    </div>
                    {isSelected && (
                      <Check size={16} aria-label="Selected business" />
                    )}
                  </li>
                );
              })}
          </ol>
          {observation.coverage === "sparse" && (
            <p className="maps-evidence-note">
              Only these results were returned. An absent business has no
              observed rank.
            </p>
          )}
        </>
      ) : (
        <p className="maps-evidence-note">
          {observation.status === "failed"
            ? observation.message
            : observation.status === "excluded"
              ? observation.reason
              : observation.status === "pending"
                ? "This point has not completed."
                : "No observation was saved for this point."}
        </p>
      )}
      <footer>
        <span>Source</span>
        <strong>{run.spec.source}</strong>
        <span>
          {run.provenance === "invented"
            ? "Invented data"
            : "Collected observation"}
        </span>
      </footer>
    </aside>
  );
}
