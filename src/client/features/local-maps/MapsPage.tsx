import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import {
  listMapsCampaigns,
  createMapsCampaign,
  saveMapsFixture,
  getMapsHistory,
  getMapsRun,
} from "@/serverFunctions/localMaps";
import { mapsBusinessSchema } from "@/shared/local-maps";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { mapsFixture } from "./mapsFixture";
import { MapsWorkbench } from "./MapsWorkbench";

export function MapsPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [campaignId, setCampaignId] = useState("");
  const [runId, setRunId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const example = useRef({
    campaign: crypto.randomUUID(),
    previous: crypto.randomUUID(),
    current: crypto.randomUUID(),
  });
  const campaigns = useQuery({
    queryKey: ["mapsCampaigns", projectId],
    queryFn: () => listMapsCampaigns({ data: { projectId } }),
  });
  const selected =
    campaigns.data?.find((item) => item.id === campaignId) ??
    campaigns.data?.[0];
  const history = useQuery({
    queryKey: ["mapsHistory", projectId, selected?.id],
    queryFn: () =>
      getMapsHistory({ data: { projectId, campaignId: selected!.id } }),
    enabled: !!selected,
  });
  const selectedRun =
    history.data?.find((item) => item.id === runId) ?? history.data?.[0];
  const previousRun = history.data?.find(
    (item) =>
      item.id !== selectedRun?.id &&
      item.observedTo &&
      selectedRun?.observedFrom &&
      item.observedTo < selectedRun.observedFrom,
  );
  const current = useQuery({
    queryKey: ["mapsRun", projectId, selected?.id, selectedRun?.id],
    queryFn: () => getMapsRun({ data: { projectId, runId: selectedRun!.id } }),
    enabled: !!selectedRun,
  });
  const previous = useQuery({
    queryKey: ["mapsRun", projectId, selected?.id, previousRun?.id],
    queryFn: () => getMapsRun({ data: { projectId, runId: previousRun!.id } }),
    enabled: !!previousRun,
  });
  async function openExample() {
    setBusy(true);
    setError("");
    try {
      const ids = example.current;
      await createMapsCampaign({
        data: {
          projectId,
          campaign: {
            id: ids.campaign,
            name: "Northline Tile · example",
            business: { kind: "cid", value: "example-northline" },
          },
        },
      });
      await saveMapsFixture({
        data: {
          projectId,
          input: {
            campaignId: ids.campaign,
            run: mapsFixture(ids.previous, true),
          },
        },
      });
      await saveMapsFixture({
        data: {
          projectId,
          input: { campaignId: ids.campaign, run: mapsFixture(ids.current) },
        },
      });
      await queryClient.invalidateQueries({
        queryKey: ["mapsCampaigns", projectId],
      });
      setCampaignId(ids.campaign);
      setRunId(ids.current);
      await queryClient.invalidateQueries({
        queryKey: ["mapsHistory", projectId, ids.campaign],
      });
    } catch (failure) {
      setError(getStandardErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  const failure =
    campaigns.error ?? history.error ?? current.error ?? previous.error;
  return (
    <main className="search-workspace">
      <header className="search-workspace-header">
        <div>
          <span className="maps-eyebrow">Local search / Maps</span>
          <h1>Maps visibility</h1>
        </div>
        <span className="maps-example-label">
          <MapPin size={13} aria-hidden="true" />
          Invented-data preview
        </span>
      </header>
      {error || failure ? (
        <p className="maps-error" role="alert">
          {error || getStandardErrorMessage(failure)}
        </p>
      ) : null}
      {campaigns.isPending ? (
        <p className="maps-status" role="status">
          Loading saved campaigns…
        </p>
      ) : selected ? (
        <>
          <div className="maps-toolbar">
            <label htmlFor="maps-campaign">Campaign</label>
            <select
              id="maps-campaign"
              value={selected.id}
              onChange={(event) => {
                setCampaignId(event.target.value);
                setRunId("");
              }}
            >
              {campaigns.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <label htmlFor="maps-date">Run date</label>
            <select
              id="maps-date"
              value={selectedRun?.id ?? ""}
              onChange={(event) => setRunId(event.target.value)}
              disabled={!history.data?.length}
            >
              {history.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {new Date(item.observedFrom ?? item.createdAt).toLocaleString(
                    "en-CA",
                    {
                      timeZone: "UTC",
                    },
                  )}{" "}
                  UTC · {item.query}
                </option>
              ))}
            </select>
          </div>
          {current.data && (
            <MapsWorkbench
              key={selected.id}
              run={current.data}
              previous={previous.data ?? null}
              name={selected.name}
              business={mapsBusinessSchema.parse({
                kind: selected.identityKind,
                value: selected.identityValue,
              })}
            />
          )}
          {(history.isPending || current.isFetching) && (
            <p className="maps-status" role="status">
              Loading saved evidence…
            </p>
          )}
          {history.isSuccess && !history.data.length && (
            <p className="maps-status">No saved runs for this campaign.</p>
          )}
        </>
      ) : (
        !campaigns.isError && (
          <section className="maps-empty">
            <h2>Your geographic search history starts here.</h2>
            <p>
              Explore a saved example with two dates, competitors and
              point-by-point evidence. All businesses and rankings in the
              example are invented.
            </p>
            <button
              className="maps-action"
              disabled={busy}
              onClick={openExample}
            >
              {busy ? "Saving example…" : "Open invented example"}
            </button>
            <p>No search provider runs from this screen.</p>
          </section>
        )
      )}
    </main>
  );
}
