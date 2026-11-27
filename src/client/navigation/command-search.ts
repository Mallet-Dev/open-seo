/**
 * Ranking for the command palette. Pure so it can be unit tested without a
 * router or DOM.
 *
 * People rarely remember an internal tool name ("GSC Insights"), but they do
 * recognise the job they want done ("clicks", "map pack", "competitor"). Each
 * command therefore carries plain-language keywords, and a query matches when
 * every typed word appears in the label, group or keywords.
 */

export interface CommandEntry {
  id: string;
  label: string;
  group: string;
  keywords?: readonly string[];
}

/** Job-oriented search words for each project tool, keyed by route path. */
export const TOOL_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  "/p/$projectId": ["home", "overview", "summary", "reports"],
  "/p/$projectId/keywords": [
    "ideas",
    "volume",
    "difficulty",
    "cpc",
    "search demand",
  ],
  "/p/$projectId/saved": ["bookmarks", "keyword list", "shortlist"],
  "/p/$projectId/rank-tracking": ["positions", "rankings", "serp", "tracker"],
  "/p/$projectId/performance": [
    "google analytics",
    "ga4",
    "traffic",
    "sessions",
    "conversions",
  ],
  "/p/$projectId/maps": [
    "local rankings",
    "grid",
    "map pack",
    "google business profile",
    "gbp",
  ],
  "/p/$projectId/reviews": ["google reviews", "ratings", "reputation"],
  "/p/$projectId/search-performance": [
    "search console",
    "gsc",
    "clicks",
    "impressions",
    "queries",
    "ctr",
  ],
  "/p/$projectId/domain": [
    "competitor",
    "domain traffic",
    "top pages",
    "site explorer",
  ],
  "/p/$projectId/backlinks": ["links", "referring domains", "anchors"],
  "/p/$projectId/audit": ["crawl", "technical", "broken links", "errors"],
  "/p/$projectId/brand-lookup": ["ai mentions", "chatgpt", "llm", "brand"],
  "/p/$projectId/prompt-explorer": ["ai answers", "llm prompts", "chatgpt"],
  "/ai": ["mcp", "api", "connect", "claude"],
};

function normalise(value: string): string {
  return value.toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Score one entry for a query. Higher is better; null means no match.
 * Label prefix beats label word beats group/keyword matches.
 */
export function scoreCommand(
  entry: CommandEntry,
  query: string,
): number | null {
  const terms = normalise(query).split(" ").filter(Boolean);
  if (terms.length === 0) return 0;

  const label = normalise(entry.label);
  const group = normalise(entry.group);
  const keywords = (entry.keywords ?? []).map(normalise);
  const haystack = [label, group, ...keywords].join(" | ");

  let score = 0;
  for (const term of terms) {
    if (!haystack.includes(term)) return null;
    if (label.startsWith(term)) score += 30;
    else if (label.split(" ").some((word) => word.startsWith(term)))
      score += 20;
    else if (label.includes(term)) score += 12;
    else if (keywords.some((keyword) => keyword.startsWith(term))) score += 8;
    else score += 4;
  }
  return score;
}

/**
 * Order entries for display. With an empty query, recently used commands come
 * first (most recent first) and the rest keep their natural order. With a
 * query, entries sort by score, and recency breaks ties.
 */
export function rankCommands<T extends CommandEntry>(
  entries: readonly T[],
  query: string,
  recentIds: readonly string[] = [],
): T[] {
  const recency = (id: string) => {
    const index = recentIds.indexOf(id);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
  };

  const scored = entries
    .map((entry, order) => ({
      entry,
      order,
      score: scoreCommand(entry, query),
    }))
    .filter(
      (item): item is { entry: T; order: number; score: number } =>
        item.score !== null,
    );

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const recentA = recency(a.entry.id);
    const recentB = recency(b.entry.id);
    if (recentA !== recentB) return recentA < recentB ? -1 : 1;
    return a.order - b.order;
  });

  return scored.map((item) => item.entry);
}

/** Put an id at the front of the recent list, without duplicates. */
export function pushRecent(
  recentIds: readonly string[],
  id: string,
  limit = 5,
): string[] {
  return [id, ...recentIds.filter((existing) => existing !== id)].slice(
    0,
    limit,
  );
}
