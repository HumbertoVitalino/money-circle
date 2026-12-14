// Composition of the administrator's panel for the screen (server only), intent
// 261213-pre-release-admin. Every call opens the person's transaction (path 1), so the database
// itself checks that she is in private.admin (NFR1); no service key and no identifier received. The
// log line and the metric carry only the route and the outcome, never a person (NFR2).
import { createAdminInsightsPort } from "@/admin-insights/application/get-admin-overview";
import type { AdminPanelV1, SeriesDaysV1 } from "@/admin-insights/contracts/admin-insights-port.v1";
import { createAdminInsightsRepository } from "@/admin-insights/infrastructure/admin-insights-repository";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { correlationIdFrom, observe } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export const ADMIN_ROUTES = { panel: "admin.panel" } as const;

/** FR3: the panel's numbers and the series of the window; NOT_FOUND for anyone else. */
export function loadAdminPanelFor(
  session: PersonSession,
  days: SeriesDaysV1,
  options: { correlationId?: string } = {},
): Promise<Result<AdminPanelV1>> {
  return observe(
    ADMIN_ROUTES.panel,
    correlationIdFrom(options.correlationId),
    () =>
      withPersonTransaction(session, (tx) =>
        createAdminInsightsPort({ repository: createAdminInsightsRepository(tx) }).panel(days),
      ),
    (result) => (result.ok ? "ok" : result.error.code),
  );
}
