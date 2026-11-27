import { useQuery } from "@tanstack/react-query";
import { getMapsTrend } from "@/serverFunctions/localMaps";
import type { MapsScanPoint } from "@/shared/maps-metrics";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
  });

/** Scan labels by run: the date, plus the time when two scans share a day. */
function scanLabels(scans: MapsScanPoint[]) {
  const days = scans.map((s) => (s.observedAt ? day(s.observedAt) : null));
  const withTime = days.some((d, i) => d !== null && days.indexOf(d) !== i);
  return new Map(
    scans.map((s) => {
      if (!s.observedAt) return [s.runId, "Undated"];
      const label = day(s.observedAt);
      return [s.runId, withTime ? `${label}, ${time(s.observedAt)}` : label];
    }),
  );
}

const pct = (v: number | null) =>
  v === null ? "Unknown" : `${Math.round(v * 100)}%`;

/** The latest run of scans that share one grid: a scan with different
 *  settings starts a new line, because its numbers are not comparable. */
function comparableTail(scans: MapsScanPoint[]) {
  let start = scans.length - 1;
  while (start > 0 && scans[start].comparable) start--;
  return scans.slice(start);
}

/** Vertical position in the plot, as a percentage from the top. */
const y = (share: number) => (1 - share) * 100;

/** Lines are drawn in a 100 x 100 SVG stretched to the plot; labels and dots
 *  are HTML placed by percentage, so text stays the same size at any width. */
function TrendChart({
  scans,
  labels,
}: {
  scans: MapsScanPoint[];
  labels: Map<string, string>;
}) {
  const x = (i: number) => (i / (scans.length - 1)) * 100;
  const line = (pick: (s: MapsScanPoint) => number | null) =>
    scans
      .flatMap((s, i) => {
        const v = pick(s);
        return v === null ? [] : [`${x(i)},${y(v)}`];
      })
      .join(" ");
  return (
    <figure
      className="maps-trend-chart"
      role="img"
      aria-label="Top-3 share by scan for you and the strongest rival. The table below has the same numbers."
    >
      <div className="maps-trend-ticks" aria-hidden="true">
        {[1, 0.5, 0].map((tick) => (
          <span key={tick} style={{ top: `${y(tick)}%` }}>
            {tick * 100}%
          </span>
        ))}
      </div>
      <div className="maps-trend-plot" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {[0, 0.5, 1].map((tick) => (
            <line
              key={tick}
              x1={0}
              x2={100}
              y1={y(tick)}
              y2={y(tick)}
              className="maps-trend-grid"
            />
          ))}
          <polyline
            points={line((s) => s.bestRival?.top3Share ?? null)}
            className="maps-trend-rival"
          />
          <polyline
            points={line((s) => s.top3Share)}
            className="maps-trend-you"
          />
        </svg>
        {scans.map((s, i) =>
          s.top3Share === null ? null : (
            <span
              key={s.runId}
              className="maps-trend-dot"
              style={{ left: `${x(i)}%`, top: `${y(s.top3Share)}%` }}
            />
          ),
        )}
      </div>
      <div className="maps-trend-dates" aria-hidden="true">
        {scans.map((s, i) => (
          <span key={s.runId} style={{ left: `${x(i)}%` }}>
            {labels.get(s.runId)}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function MapsTrend({
  projectId,
  campaignId,
  runId,
}: {
  projectId: string;
  campaignId: string;
  /** Refetch when a new run is shown. */
  runId: string;
}) {
  const trend = useQuery({
    queryKey: ["mapsTrend", projectId, campaignId, runId],
    queryFn: () => getMapsTrend({ data: { projectId, campaignId } }),
  });
  if (trend.isPending)
    return (
      <section className="maps-trend maps-trend-loading" aria-busy="true" />
    );
  if (!trend.data) return null;
  const scans = comparableTail(trend.data.scans);
  const labels = scanLabels(scans);
  return (
    <section className="maps-trend" aria-labelledby="maps-trend-title">
      <header>
        <h2 id="maps-trend-title">Trend on this grid</h2>
        <p>
          {scans.length < 2
            ? "One scan so far. The next scan on the same grid starts the trend."
            : `${scans.length} scans with the same query, depth, zoom and points.`}
        </p>
        <ul className="maps-trend-key" aria-hidden="true">
          <li data-series="you">You</li>
          <li data-series="rival">Strongest rival</li>
        </ul>
      </header>
      {scans.length >= 2 && <TrendChart scans={scans} labels={labels} />}
      <details className="maps-trend-table">
        <summary>Numbers by scan</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Scan</th>
              <th scope="col">Top-3 share</th>
              <th scope="col">Avg. where found</th>
              <th scope="col">Avg. total</th>
              <th scope="col">Strongest rival</th>
            </tr>
          </thead>
          <tbody>
            {scans.toReversed().map((s) => (
              <tr key={s.runId}>
                <th scope="row">{labels.get(s.runId)}</th>
                <td>{pct(s.top3Share)}</td>
                <td>{s.arp?.toFixed(1) ?? "Not found"}</td>
                <td>{s.atrp?.toFixed(1) ?? "Unknown"}</td>
                <td>
                  {s.bestRival
                    ? `${s.bestRival.name}, ${pct(s.bestRival.top3Share)}`
                    : "None returned"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
