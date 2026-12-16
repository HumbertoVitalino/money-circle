// AdminInsights application (intent 261213-pre-release-admin, FR3.1, FR3.3 to FR3.8): the panel,
// bound to the caller. Anyone the database does not find in private.admin gets NOT_FOUND
// `admin.notFound`, which the screen answers as 404, exactly as an address that does not exist;
// the administrator gets the numbers computed now and the series of the window, completed day by
// day ("sem registro" for a day without a recorded row). The composition
// (src/app/_server/admin-use-cases.ts) builds it over the person's transaction; the unit tests over
// the in-memory double.
import type {
  AdminInsightsPortV1,
  AdminPanelV1,
  SeriesDaysV1,
} from "@/admin-insights/contracts/admin-insights-port.v1";
import { ADMIN_REASONS, completeSeries } from "@/admin-insights/domain/metrics";
import type { AdminInsightsRepository } from "@/admin-insights/infrastructure/admin-insights-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { notFound, ok } from "@/shared-kernel/result";

export interface AdminInsightsDeps {
  repository: AdminInsightsRepository;
}

export async function getAdminOverview(
  deps: AdminInsightsDeps,
  days: SeriesDaysV1,
): Promise<Result<AdminPanelV1>> {
  const overview = await deps.repository.overview();
  if (!overview) return notFound(ADMIN_REASONS.notFound);
  const series = await deps.repository.series(days);
  if (!series) return notFound(ADMIN_REASONS.notFound);
  const completed = completeSeries(series.from, series.to, series.rows);
  if (!completed.ok) return completed;
  return ok({
    overview,
    days,
    series: completed.value,
    lastRecordedAt: series.lastRecordedAt,
  });
}

export function createAdminInsightsPort(deps: AdminInsightsDeps): AdminInsightsPortV1 {
  return { panel: (days) => getAdminOverview(deps, days) };
}
