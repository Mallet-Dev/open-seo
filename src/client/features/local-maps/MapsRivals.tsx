import type { MapsBusiness } from "@/shared/local-maps";
import type { MapsRival } from "@/shared/maps-metrics";

const SHOWN = 6;

/** Who owns the map pack across this grid. Choosing a row draws that
 *  business on the grid, so a rival's coverage reads against your own. */
export function MapsRivals({
  rivals,
  view,
  onShow,
}: {
  rivals: MapsRival[];
  view: MapsBusiness;
  onShow: (rival: MapsRival) => void;
}) {
  const tracked = rivals.find((rival) => rival.tracked);
  const top = rivals.slice(0, SHOWN);
  const rows = tracked && !top.includes(tracked) ? [...top, tracked] : top;
  const most = Math.max(1, ...rows.map((rival) => rival.successful));
  const viewKey = `${view.kind}:${view.value}`;
  return (
    <section className="maps-rivals" aria-labelledby="maps-rivals-title">
      <header>
        <h2 id="maps-rivals-title">Who wins this area</h2>
        <p>Ranked by points in the top 3. Choose a business to see its grid.</p>
      </header>
      <div
        className="maps-comparison-scroll"
        tabIndex={0}
        role="region"
        aria-label="Businesses in this scan"
      >
        <table>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Business</th>
              <th scope="col">Top-3 points</th>
              <th scope="col">Found</th>
              <th scope="col">Avg. where found</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((rival) => {
              const position = rivals.indexOf(rival) + 1;
              const shown =
                rival.key === viewKey ||
                (rival.tracked &&
                  rivals.some((r) => r.tracked && r.key === viewKey));
              return (
                <tr
                  key={rival.key}
                  data-tracked={rival.tracked || undefined}
                  aria-current={shown || undefined}
                >
                  <td>{position}</td>
                  <th scope="row">
                    <button type="button" onClick={() => onShow(rival)}>
                      {rival.name}
                      {rival.nameMissing && (
                        <small>
                          {rival.identity.kind === "cid" ? "CID" : "Place ID"}{" "}
                          {rival.identity.value}
                        </small>
                      )}
                      {rival.tracked && <span className="maps-you">You</span>}
                    </button>
                  </th>
                  <td>
                    <span className="maps-share">
                      <span
                        className="maps-share-bar"
                        style={{ width: `${(rival.top3 / most) * 100}%` }}
                        aria-hidden="true"
                      />
                      <span>
                        {rival.top3}
                        <small> / {rival.successful}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    {rival.found}
                    <small> / {rival.successful}</small>
                  </td>
                  <td>
                    {rival.arp === null ? "Not found" : rival.arp.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="maps-rivals-note">
        Same scan and the same successful points for every business. Averages
        use only the points where that business was returned.
      </p>
    </section>
  );
}
