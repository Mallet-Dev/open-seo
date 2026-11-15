import { useRef, useState } from "react";
import { Check, Compass, MapPin, Minus, X } from "lucide-react";
import {
  compareMapsRuns,
  mapsPointRank,
  mapsRunSummary,
  type MapsBusiness,
  type MapsRun,
} from "@/shared/local-maps";

function pointLabel(run: MapsRun, index: number, business: MapsBusiness) {
  const point = run.points[index];
  const rank = mapsPointRank(point, business);
  if (rank !== null) return `Rank ${rank}`;
  if (point.status === "success") return "Not found in returned results";
  return {
    unobserved: "Not observed",
    failed: "Search failed",
    excluded: "Excluded",
    pending: "Pending",
  }[point.status];
}
export function MapsWorkbench({
  run,
  previous,
  name,
  business,
}: {
  run: MapsRun;
  previous: MapsRun | null;
  name: string;
  business: MapsBusiness;
}) {
  const [selected, setSelected] = useState(12 < run.points.length ? 12 : 0);
  const [view, setView] = useState<MapsBusiness>(business);
  const [viewName, setViewName] = useState(name);
  const pointButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const active = Math.min(selected, run.points.length - 1);
  const summary = mapsRunSummary(run, view);
  const comparison = previous ? compareMapsRuns(previous, run, view) : null;
  const businesses = new Map<
    string,
    { name: string; identity: MapsBusiness }
  >();
  businesses.set(`${business.kind}:${business.value}`, {
    name,
    identity: business,
  });
  for (const point of run.points) {
    if (point.status !== "success") continue;
    for (const result of point.results) {
      const identity: MapsBusiness | null = result.cid
        ? { kind: "cid", value: result.cid }
        : result.placeId
          ? { kind: "placeId", value: result.placeId }
          : null;
      if (identity)
        businesses.set(`${identity.kind}:${identity.value}`, {
          name: result.title,
          identity,
        });
    }
  }
  if (!businesses.has(`${view.kind}:${view.value}`))
    businesses.set(`${view.kind}:${view.value}`, {
      name: `${viewName} (not returned)`,
      identity: view,
    });
  const latitudes = run.spec.points.map((point) => point.latitude);
  const longitudes = run.spec.points.map((point) => point.longitude);
  const north = Math.max(...latitudes),
    south = Math.min(...latitudes),
    east = Math.max(...longitudes),
    west = Math.min(...longitudes);
  const move = (index: number, key: string) => {
    const current = run.spec.points[index];
    const next = run.spec.points.findIndex(
      (point) =>
        point.row ===
          current.row +
            (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0) &&
        point.col ===
          current.col +
            (key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0),
    );
    if (next >= 0) {
      setSelected(next);
      pointButtons.current[next]?.focus();
    }
  };
  return (
    <section className="maps-workbench" aria-label="Maps rank evidence">
      <div className="maps-metrics">
        <div>
          <span>Found in this area</span>
          <strong>
            {summary.found}
            <small> / {summary.successful}</small>
          </strong>
          <p>successful points</p>
        </div>
        <div>
          <span>Average where found</span>
          <strong>{summary.averageWhereFound?.toFixed(1) ?? "Unknown"}</strong>
          <p>
            {comparison?.compatible &&
            comparison.averageImprovementWhereBothFound !== null
              ? `${comparison.averageImprovementWhereBothFound > 0 ? "+" : ""}${comparison.averageImprovementWhereBothFound.toFixed(1)} positions on ${comparison.bothFound} matched points`
              : "No measured comparison"}
          </p>
        </div>
        <div>
          <span>In the top three</span>
          <strong>
            {summary.top3}
            <small> points</small>
          </strong>
          <p>{summary.sparse} sparse responses</p>
        </div>
      </div>
      <div className="maps-layout">
        <div className="maps-geography">
          <header className="maps-map-heading">
            <div>
              <Compass size={18} aria-hidden="true" />
              <h2>Geographic visibility</h2>
            </div>
            <span>{run.spec.points.length} points · north up</span>
          </header>
          <div className="maps-business-bar">
            <label htmlFor="maps-business">Business</label>
            <select
              id="maps-business"
              value={`${view.kind}:${view.value}`}
              onChange={(event) => {
                const next = businesses.get(event.target.value);
                if (next) {
                  setView(next.identity);
                  setViewName(next.name);
                }
              }}
            >
              {[...businesses].map(([key, value]) => (
                <option key={key} value={key}>
                  {value.name}
                </option>
              ))}
            </select>
          </div>
          <div
            className="maps-field"
            role="group"
            aria-label="Geographic rank points. Use arrow keys to explore."
          >
            <span className="maps-north" aria-hidden="true">
              N ↑
            </span>
            <span className="maps-latitude">{north.toFixed(3)}° N</span>
            <span className="maps-longitude">{west.toFixed(3)}°</span>
            <svg
              className="maps-grid-lines"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {[...new Set(latitudes)].map((latitude) => {
                const position =
                  12 + ((north - latitude) / (north - south || 1)) * 76;
                return (
                  <line
                    key={`lat:${latitude}`}
                    x1="12"
                    y1={position}
                    x2="88"
                    y2={position}
                  />
                );
              })}
              {[...new Set(longitudes)].map((longitude) => {
                const position =
                  12 + ((longitude - west) / (east - west || 1)) * 76;
                return (
                  <line
                    key={`lng:${longitude}`}
                    x1={position}
                    y1="12"
                    x2={position}
                    y2="88"
                  />
                );
              })}
            </svg>
            {run.spec.points.map((point, index) => {
              const rank = mapsPointRank(run.points[index], view);
              const status = run.points[index].status;
              const tone =
                status !== "success"
                  ? status
                  : rank === null
                    ? "absent"
                    : rank <= 3
                      ? "strong"
                      : rank <= 10
                        ? "visible"
                        : "low";
              return (
                <button
                  key={`${point.row}:${point.col}`}
                  ref={(element) => {
                    pointButtons.current[index] = element;
                  }}
                  className={`maps-point maps-point-${tone}${active === index ? " is-selected" : ""}`}
                  style={{
                    left: `${12 + ((point.longitude - west) / (east - west || 1)) * 76}%`,
                    top: `${12 + ((north - point.latitude) / (north - south || 1)) * 76}%`,
                  }}
                  aria-label={`Point ${point.row + 1}, ${point.col + 1}: ${pointLabel(run, index, view)}`}
                  aria-pressed={active === index}
                  tabIndex={active === index ? 0 : -1}
                  onClick={() => setSelected(index)}
                  onKeyDown={(event) => {
                    if (
                      [
                        "ArrowDown",
                        "ArrowUp",
                        "ArrowLeft",
                        "ArrowRight",
                      ].includes(event.key)
                    ) {
                      event.preventDefault();
                      move(index, event.key);
                    }
                  }}
                >
                  {rank ??
                    (status === "failed" ? (
                      <X size={17} aria-hidden="true" />
                    ) : (
                      <Minus size={17} aria-hidden="true" />
                    ))}
                </button>
              );
            })}
          </div>
          <div className="maps-legend">
            <span>
              <i className="maps-key-strong" />
              1–3
            </span>
            <span>
              <i className="maps-key-visible" />
              4–10
            </span>
            <span>
              <i className="maps-key-low" />
              11+
            </span>
            <span>
              <i className="maps-key-unknown" />
              Missing / excluded
            </span>
          </div>
          <div className="maps-method">
            <span>
              {run.spec.searchType === "google-maps"
                ? "Google Maps"
                : run.spec.searchType}{" "}
              · {run.spec.device} · depth {run.spec.depth}
            </span>
            <span>
              {run.spec.languageCode} · zoom {run.spec.zoom} ·{" "}
              {run.spec.rankBasis} rank
            </span>
          </div>
        </div>
        <MapsEvidence run={run} active={active} view={view} />
      </div>
      {comparison && (
        <div className="maps-comparison">
          {comparison.compatible ? (
            <>
              <strong>Matched comparison</strong>
              <span>
                {comparison.commonSuccessful} common successful points
              </span>
              <span>{comparison.entered} entered returned results</span>
              <span>{comparison.exited} left returned results</span>
            </>
          ) : (
            <>
              <strong>Movement unavailable</strong>
              <span>{comparison.reason}</span>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function MapsEvidence({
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
