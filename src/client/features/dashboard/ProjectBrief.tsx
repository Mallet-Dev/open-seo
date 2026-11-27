import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CircleCheck, TrendingUp } from "lucide-react";
import type {
  BriefAction,
  BriefCoverage,
  ProjectBrief as ProjectBriefData,
} from "@/shared/project-brief";
import { buildProjectBrief } from "@/shared/project-brief";
import { toBriefInput } from "@/shared/project-brief-input";
import { SetupSteps } from "@/client/features/dashboard/BriefSetupSteps";
import { searchPerformanceReportQuery } from "@/client/features/search-performance/searchPerformanceQuery";
import type { getDashboardOverview } from "@/serverFunctions/dashboard";

const PRIORITY_LABEL = { high: "Act now", medium: "Soon", low: "Later" };

function relativeAge(iso: string | null, now: Date): string {
  if (!iso) return "no date";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "no date";
  const days = Math.floor((now.getTime() - ms) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "a month ago" : `${months} months ago`;
}

const SOURCE_LABEL = {
  rankings: "Rank tracking",
  searchConsole: "Search Console",
  audit: "Site audit",
  backlinks: "Backlinks",
  maps: "Maps grid",
} as const;

function ActionLink({
  projectId,
  action,
  children,
}: {
  projectId: string;
  action: BriefAction;
  children: React.ReactNode;
}) {
  const className = "brief-action";
  switch (action.kind) {
    case "rank_drop": {
      const configId = action.path.split("/")[2] ?? "";
      return (
        <Link
          to="/p/$projectId/rank-tracking/$configId"
          params={{ projectId, configId }}
          className={className}
        >
          {children}
        </Link>
      );
    }
    case "striking_distance":
    case "clicks_down":
      return (
        <Link
          to="/p/$projectId/search-performance"
          params={{ projectId }}
          className={className}
        >
          {children}
        </Link>
      );
    case "audit_critical":
      return (
        <Link
          to="/p/$projectId/audit"
          params={{ projectId }}
          className={className}
        >
          {children}
        </Link>
      );
    case "maps_share_down":
    case "maps_rival_ahead": {
      const campaignId =
        new URLSearchParams(action.path.split("?")[1]).get("campaignId") ??
        undefined;
      return (
        <Link
          to="/p/$projectId/maps"
          params={{ projectId }}
          search={{ campaignId, mapsView: "map" }}
          className={className}
        >
          {children}
        </Link>
      );
    }
    case "links_lost":
      return (
        <Link
          to="/p/$projectId/backlinks"
          params={{ projectId }}
          className={className}
        >
          {children}
        </Link>
      );
  }
}

function ActionRow({
  projectId,
  action,
  now,
}: {
  projectId: string;
  action: BriefAction;
  now: Date;
}) {
  return (
    <li>
      <ActionLink projectId={projectId} action={action}>
        <span className="brief-action-mark" data-priority={action.priority} />
        <span className="brief-action-body">
          <span className="brief-action-meta">
            <span data-priority={action.priority}>
              {PRIORITY_LABEL[action.priority]}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {SOURCE_LABEL[action.source]}, {relativeAge(action.asOf, now)}
            </span>
          </span>
          <strong>{action.title}</strong>
          <span className="brief-action-evidence">{action.evidence}</span>
        </span>
        <span className="brief-action-side">
          {action.clicksAtStake !== null && action.clicksAtStake > 0 && (
            <span className="brief-action-stake">
              <b>{action.clicksAtStake.toLocaleString("en-CA")}</b>
              <small>est. clicks / 28 days</small>
            </span>
          )}
          <span className="brief-action-cta">
            {action.cta}
            <ArrowRight aria-hidden="true" className="size-4" />
          </span>
        </span>
      </ActionLink>
    </li>
  );
}

function CoverageList({
  coverage,
  now,
}: {
  coverage: BriefCoverage[];
  now: Date;
}) {
  return (
    <ul className="brief-coverage">
      {coverage.map((item) => (
        <li key={item.source} data-state={item.state}>
          <span className="brief-coverage-dot" aria-hidden="true" />
          <span>
            <strong>{item.label}</strong>
            <small>
              {item.state === "missing"
                ? item.detail
                : `${item.detail}, ${relativeAge(item.asOf, now)}`}
              {item.state === "stale" && " (out of date)"}
            </small>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ProjectBriefSkeleton() {
  return (
    <section className="brief" aria-busy="true" aria-label="This week">
      <div className="brief-main">
        <h2 className="overview-section-title">This week</h2>
        <ul className="brief-actions">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <div className="brief-action brief-skeleton" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ProjectBrief({
  projectId,
  brief,
  now,
  searchConsolePending,
}: {
  projectId: string;
  brief: ProjectBriefData;
  now: Date;
  searchConsolePending: boolean;
}) {
  const fresh = brief.coverage.filter((c) => c.state === "fresh").length;
  const complete = fresh === brief.coverage.length;
  // With no actions and no current source, the setup steps already list
  // every source, so the coverage rail would only repeat them.
  const showRail = brief.actions.length > 0 || fresh > 0;
  const high = brief.actions.filter((a) => a.priority === "high").length;

  return (
    <section
      className="brief"
      aria-labelledby="brief-title"
      data-layout={showRail ? undefined : "single"}
    >
      <div className="brief-main">
        <div className="brief-heading">
          <h2 className="overview-section-title" id="brief-title">
            This week
          </h2>
          <p>
            {brief.actions.length === 0
              ? fresh === 0
                ? "No current data yet. These steps build the list."
                : complete
                  ? "Nothing needs action this week."
                  : "Nothing needs action in the current data."
              : `${brief.actions.length} ${brief.actions.length === 1 ? "action" : "actions"}${high > 0 ? `, ${high} to do first` : ""}. Ranked by priority, then estimated clicks.`}
          </p>
        </div>
        {brief.actions.length > 0 ? (
          <ol className="brief-actions">
            {brief.actions.map((action) => (
              <ActionRow
                key={action.id}
                projectId={projectId}
                action={action}
                now={now}
              />
            ))}
          </ol>
        ) : (
          <>
            {fresh > 0 && (
              <div className="brief-empty">
                <CircleCheck aria-hidden="true" className="size-5" />
                <p>
                  No ranking drops, critical audit issues, lost links or
                  near-page-one queries need work right now.
                  {!complete &&
                    " Some sources are missing or out of date, so this is not the full picture."}
                </p>
              </div>
            )}
            <SetupSteps projectId={projectId} coverage={brief.coverage} />
          </>
        )}
        {searchConsolePending && (
          <p className="brief-note">Loading Search Console…</p>
        )}
      </div>
      {showRail && (
        <aside className="brief-rail" aria-label="What this list is based on">
          <h3>Based on</h3>
          <CoverageList coverage={brief.coverage} now={now} />
          {brief.wins.length > 0 && (
            <>
              <h3>Wins</h3>
              <ul className="brief-wins">
                {brief.wins.map((win) => (
                  <li key={win.id}>
                    <TrendingUp aria-hidden="true" className="size-4" />
                    <span>
                      {win.title}
                      <small>{win.evidence}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="brief-note">
            Click estimates use typical click rates by position. They size the
            opportunity; they are not a forecast.
          </p>
        </aside>
      )}
    </section>
  );
}

type DashboardOverview = Awaited<ReturnType<typeof getDashboardOverview>>;

/** Loads Search Console through the same query as the Search Performance
 *  page, so opening either page after the other reuses one cached fetch. */
export function ProjectBriefSection({
  projectId,
  overview,
  overviewPending,
  gscConnected,
}: {
  projectId: string;
  overview: DashboardOverview | undefined;
  overviewPending: boolean;
  gscConnected: boolean;
}) {
  const gscQuery = useQuery({
    ...searchPerformanceReportQuery(projectId),
    enabled: gscConnected,
  });
  if (!overview) return overviewPending ? <ProjectBriefSkeleton /> : null;
  const now = new Date();
  const brief = buildProjectBrief(
    toBriefInput(
      overview,
      gscConnected ? gscQuery.data : null,
      now,
      !gscConnected
        ? "Not connected"
        : gscQuery.isPending
          ? "Loading"
          : "Connected, but no data came back. Reconnect it in settings.",
    ),
  );
  return (
    <ProjectBrief
      projectId={projectId}
      brief={brief}
      now={now}
      searchConsolePending={gscConnected && gscQuery.isPending}
    />
  );
}
