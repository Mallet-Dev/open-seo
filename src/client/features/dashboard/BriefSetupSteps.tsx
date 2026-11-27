import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { BriefCoverage, BriefSourceKey } from "@/shared/project-brief";

type SetupStep = { missing: string; stale: string; why: string };

const SETUP_STEP: Record<BriefSourceKey, SetupStep> = {
  rankings: {
    missing: "Track keywords and run a check",
    stale: "Run a fresh rank check",
    why: "Shows which keywords dropped and which pages need work first.",
  },
  searchConsole: {
    missing: "Connect Search Console",
    stale: "Check the Search Console connection",
    why: "Free Google data: real clicks, and the queries close to page one.",
  },
  audit: {
    missing: "Run a site audit",
    stale: "Run a new site audit",
    why: "Finds broken pages, missing tags and indexing problems.",
  },
  backlinks: {
    missing: "Check backlinks",
    stale: "Refresh the backlink snapshot",
    why: "Shows linking sites gained and lost since the last snapshot.",
  },
  maps: {
    missing: "Run a Maps grid scan",
    stale: "Run a fresh Maps grid scan",
    why: "Shows where on the map you appear in the top 3, and which rival beats you there.",
  },
};

function SetupLink({
  projectId,
  source,
  children,
}: {
  projectId: string;
  source: BriefSourceKey;
  children: React.ReactNode;
}) {
  const props = { params: { projectId }, className: "brief-action" };
  switch (source) {
    case "rankings":
      return (
        <Link to="/p/$projectId/rank-tracking" {...props}>
          {children}
        </Link>
      );
    case "searchConsole":
      return (
        <Link to="/p/$projectId/search-performance" {...props}>
          {children}
        </Link>
      );
    case "audit":
      return (
        <Link to="/p/$projectId/audit" {...props}>
          {children}
        </Link>
      );
    case "backlinks":
      return (
        <Link to="/p/$projectId/backlinks" {...props}>
          {children}
        </Link>
      );
    case "maps":
      return (
        <Link to="/p/$projectId/maps" {...props}>
          {children}
        </Link>
      );
  }
}

/** Sources that are missing or out of date, as the steps that would make the
 *  list complete. Shown only when there are no actions to rank. */
export function SetupSteps({
  projectId,
  coverage,
}: {
  projectId: string;
  coverage: BriefCoverage[];
}) {
  const steps = coverage.filter(
    (c) => c.state !== "fresh" && c.detail !== "Loading",
  );
  if (steps.length === 0) return null;
  return (
    <ol className="brief-actions brief-setup">
      {steps.map((c) => {
        const step = SETUP_STEP[c.source];
        const title =
          c.state === "stale"
            ? step.stale
            : c.source === "searchConsole" && c.detail.startsWith("Connected")
              ? "Reconnect Search Console"
              : c.source === "rankings" && c.detail.includes("tracked")
                ? "Run a rank check"
                : step.missing;
        return (
          <li key={c.source}>
            <SetupLink projectId={projectId} source={c.source}>
              <span className="brief-action-mark" />
              <span className="brief-action-body">
                <span className="brief-action-meta">
                  <span>
                    {c.label}: {c.state === "stale" ? "out of date" : c.detail}
                  </span>
                </span>
                <strong>{title}</strong>
                <span className="brief-action-evidence">{step.why}</span>
              </span>
              <span className="brief-action-side">
                <span className="brief-action-cta">
                  Open
                  <ArrowRight aria-hidden="true" className="size-4" />
                </span>
              </span>
            </SetupLink>
          </li>
        );
      })}
    </ol>
  );
}
