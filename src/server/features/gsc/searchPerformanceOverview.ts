import {
  GscNotConnectedError,
  GscService,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import {
  resolveDateRange,
  type GscPerformanceFilter,
} from "@/server/features/gsc/searchAnalytics";
import {
  buildStrikingDistanceRows,
  previousPeriod,
  sumSearchTotals,
  toDimensionRows,
} from "@/server/features/gsc/searchPerformanceReport";
import type { z } from "zod";
import type { searchPerformanceInputSchema } from "@/types/schemas/search-performance";

type SearchPerformanceInput = z.infer<typeof searchPerformanceInputSchema>;

// query x page fan-out needs more rows to find the 5..20 band.
const STRIKING_DISTANCE_FETCH_LIMIT = 1000;
// dimensions:["date"] returns one row per day; the longest range is ~92 days.
const DAILY_ROW_LIMIT = 200;
const COUNTRY_ROW_LIMIT = 25;

/** Build GSC filter groups shared by every call. Device applies everywhere;
 *  country applies everywhere except the country breakdown itself (so the
 *  dropdown keeps every option visible while one country is selected). */
export function buildGscFilters(data: { device?: string; country?: string }): {
  deviceFilters: GscPerformanceFilter[];
  filters: GscPerformanceFilter[];
} {
  const deviceFilters: GscPerformanceFilter[] = data.device
    ? [{ dimension: "device", operator: "equals", expression: data.device }]
    : [];
  const filters: GscPerformanceFilter[] = data.country
    ? [
        ...deviceFilters,
        { dimension: "country", operator: "equals", expression: data.country },
      ]
    : deviceFilters;
  return { deviceFilters, filters };
}

/** Not connected, or a dead/denied grant (token failure or 401/403): the page
 *  renders the connect card. Other statuses (429, 5xx) are real faults. */
export function isExpectedConnectionFailure(error: unknown): boolean {
  return error instanceof GscNotConnectedError || isExpectedGrantFailure(error);
}

/**
 * The Search Performance overview: current + previous-period totals, the
 * striking-distance rows, and the country list that powers the filter dropdown.
 * Shared by the Search Performance page, the overview brief and MCP. All
 * first-party GSC data, free.
 */
export async function getSearchPerformanceOverview(
  projectId: string,
  data: Omit<SearchPerformanceInput, "projectId">,
) {
  const { startDate, endDate } = resolveDateRange({
    dateRange: data.dateRange,
  });
  const prev = previousPeriod(startDate, endDate);
  const { deviceFilters, filters } = buildGscFilters(data);

  try {
    const [current, previous, queryPages, countries] = await Promise.all([
      GscService.getPerformance({
        projectId,
        startDate,
        endDate,
        dimensions: ["date"],
        filters,
        rowLimit: DAILY_ROW_LIMIT,
      }),
      GscService.getPerformance({
        projectId,
        startDate: prev.startDate,
        endDate: prev.endDate,
        dimensions: ["date"],
        filters,
        rowLimit: DAILY_ROW_LIMIT,
      }),
      GscService.getPerformance({
        projectId,
        startDate,
        endDate,
        dimensions: ["query", "page"],
        filters,
        rowLimit: STRIKING_DISTANCE_FETCH_LIMIT,
      }),
      GscService.getPerformance({
        projectId,
        startDate,
        endDate,
        dimensions: ["country"],
        filters: deviceFilters,
        rowLimit: COUNTRY_ROW_LIMIT,
      }),
    ]);

    return {
      connected: true as const,
      range: {
        startDate,
        endDate,
        prevStartDate: prev.startDate,
        prevEndDate: prev.endDate,
      },
      totals: sumSearchTotals(current.rows),
      prevTotals: sumSearchTotals(previous.rows),
      strikingDistance: buildStrikingDistanceRows(queryPages.rows),
      countries: toDimensionRows(countries.rows),
    };
  } catch (error) {
    if (isExpectedConnectionFailure(error)) {
      return { connected: false as const };
    }
    throw error;
  }
}
