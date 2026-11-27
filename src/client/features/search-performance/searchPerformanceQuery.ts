import { getSearchPerformanceReport } from "@/serverFunctions/searchPerformance";
import type {
  SearchPerformanceDateRange,
  SearchPerformanceDevice,
} from "@/types/schemas/search-performance";

export const ALL_FILTER = "ALL";

/**
 * One query definition for the Search Performance overview, so the project
 * overview (its GSC card and its brief) and the Search Performance page share
 * one cache entry for the default 28-day view instead of fetching it twice.
 */
export function searchPerformanceReportQuery(
  projectId: string,
  range: SearchPerformanceDateRange = "last_28_days",
  device: SearchPerformanceDevice | typeof ALL_FILTER = ALL_FILTER,
  country: string = ALL_FILTER,
) {
  return {
    queryKey: ["searchPerformance", projectId, range, device, country],
    queryFn: () =>
      getSearchPerformanceReport({
        data: {
          projectId,
          dateRange: range,
          ...(device === ALL_FILTER ? {} : { device }),
          ...(country === ALL_FILTER ? {} : { country }),
        },
      }),
  } as const;
}
