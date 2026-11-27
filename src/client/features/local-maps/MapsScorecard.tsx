import type { MapsGridMetrics } from "@/shared/maps-metrics";

function Delta({
  now,
  before,
  better,
  format,
}: {
  now: number | null;
  before: number | null | undefined;
  better: "higher" | "lower";
  format: (value: number) => string;
}) {
  if (now === null || before === null || before === undefined)
    return <p>No comparable earlier scan</p>;
  const change = now - before;
  if (Math.abs(change) < 1e-9) return <p>No change since the last scan</p>;
  const good = better === "higher" ? change > 0 : change < 0;
  return (
    <p data-tone={good ? "good" : "bad"}>
      {change > 0 ? "+" : "−"}
      {format(Math.abs(change))} since the last scan
    </p>
  );
}

const share = (value: number) => `${Math.round(value * 100)}`;
const rank = (value: number) => value.toFixed(1);

/** The four numbers a local SEO reads first, each with its change against
 *  the last scan on the same grid. Share and ARP read together: a good ARP
 *  with a low share means strong close to the shop and weak further out. */
export function MapsScorecard({
  metrics,
  previous,
}: {
  metrics: MapsGridMetrics;
  previous: MapsGridMetrics | null;
}) {
  return (
    <div className="maps-metrics" data-count="4">
      <div>
        <span>Top-3 share</span>
        <strong>
          {metrics.top3Share === null ? "Unknown" : share(metrics.top3Share)}
          {metrics.top3Share !== null && <small>%</small>}
        </strong>
        <Delta
          now={metrics.top3Share}
          before={previous?.top3Share}
          better="higher"
          format={(v) => `${share(v)} pts`}
        />
      </div>
      <div>
        <span>Average rank where found</span>
        <strong>{metrics.arp === null ? "Unknown" : rank(metrics.arp)}</strong>
        <Delta
          now={metrics.arp}
          before={previous?.arp}
          better="lower"
          format={rank}
        />
      </div>
      <div>
        <span>Average total rank</span>
        <strong>
          {metrics.atrp === null ? "Unknown" : rank(metrics.atrp)}
        </strong>
        <p>Not found counts as {metrics.notFoundScore}</p>
      </div>
      <div>
        <span>Found in this area</span>
        <strong>
          {metrics.found}
          <small> / {metrics.successful}</small>
        </strong>
        <Delta
          now={metrics.found}
          before={previous?.found}
          better="higher"
          format={(v) => `${v} ${v === 1 ? "point" : "points"}`}
        />
      </div>
    </div>
  );
}
