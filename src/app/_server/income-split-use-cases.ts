// Composition of the U6 use cases for the screens (server only). Every call opens the person's
// transaction (path 1) and builds the ports and repositories over that `tx`, so the Divisão is
// read in one transaction (NFR1.21) and each write is all or nothing; none uses a service key.
// - F7: the Divisão of /divisao?mes=YYYY-MM (loadSplitFor, loadSplitPage, loadSplitMonthFor).
// - F6, F8, F9 (intent 261206, U1): the consent, the visibility and the consent withdrawal.
// Logs and metrics use the codes split.view, split.freeze, split.consent, income.visibility and
// income.consent_withdraw, never an income, a proportion, a share, a name or an id (NFR13.13).
import type { IncomeSplitDeps } from "@/income-split/application/deps";
import {
  chooseVisibility,
  giveConsent,
  withdrawConsent,
} from "@/income-split/application/manage-income";
import { loadSplitMonth, type SplitView } from "@/income-split/application/read-split";
import type { IncomeVisibility } from "@/income-split/domain/income";
import { resolveMonth } from "@/monthly-overview/domain/month-window";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import {
  type PersonSession,
  type PersonTransactionOptions,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { observe } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { notFound, ok } from "@/shared-kernel/result";
import { SPLIT_ROUTES, splitDepsFor } from "./income-split-deps";
import { servicesFor, type Services } from "./use-cases";

export { SPLIT_ROUTES } from "./income-split-deps";

export interface SplitOptions {
  now?: Date;
  correlationId?: string;
  /** Injected by the integration tests. */
  database?: PersonTransactionOptions["database"];
}

function runSplit<T>(
  session: PersonSession,
  options: SplitOptions,
  work: (deps: IncomeSplitDeps, services: Services) => Promise<T>,
): Promise<T> {
  return withPersonTransaction(
    session,
    (tx) => {
      const services = servicesFor(tx, session.personId, options.correlationId);
      return work(splitDepsFor(tx, services, options), services);
    },
    { database: options.database },
  );
}

/** What /divisao shows: the current organizer, the switcher's list and the month's split. */
export interface SplitPageData {
  organizer: OrganizerSummaryV1;
  organizers: OrganizerSummaryV1[];
  view: SplitView;
}

/** F2: the Divisão of the current organizer in the month of the address, in one transaction. */
export function loadSplitFor(
  session: PersonSession,
  input: { month?: unknown },
  options: SplitOptions = {},
): Promise<Result<SplitPageData>> {
  const now = options.now ?? new Date();
  const month = resolveMonth(input.month, now);
  return runSplit(session, { ...options, now }, async (deps, services) => {
    const current = await services.organizers.getLastUsedOrganizer();
    if (!current.ok) return current;
    const organizers = await services.organizers.listMyOrganizers();
    if (!organizers.ok) return organizers;
    const organizer = organizers.value.find((o) => o.organizerId === current.value);
    if (!organizer) return notFound();
    const view = await loadSplitMonth({ organizerId: organizer.organizerId, month }, deps);
    if (!view.ok) return view;
    return ok({ organizer, organizers: organizers.value, view: view.value });
  });
}

function outcomeOf<T>(result: Result<T>): string {
  return result.ok ? "ok" : result.error.code;
}

/** The /divisao page load, logged and measured as split.view. */
export function loadSplitPage(
  session: PersonSession,
  input: { month?: unknown },
  options: SplitOptions & { correlationId: string },
): Promise<Result<SplitPageData>> {
  return observe(
    SPLIT_ROUTES.view,
    options.correlationId,
    () => loadSplitFor(session, input, options),
    outcomeOf,
  );
}

/** F2: another month chosen in the navigation, or "Tentar de novo". */
export function loadSplitMonthFor(
  session: PersonSession,
  input: { organizerId: string; month: string },
  options: SplitOptions = {},
): Promise<Result<SplitView>> {
  return runSplit(session, options, (deps) => loadSplitMonth(input, deps));
}

/** F6, BR3.1: the consent to use the profile income in the organizer. */
export function giveConsentFor(
  session: PersonSession,
  input: { organizerId: string },
  options: SplitOptions = {},
): Promise<Result<{ created: boolean }>> {
  return runSplit(session, options, (deps) => giveConsent(input, deps));
}

/** F8, BR3.2: "Só a proporção" or "O valor". */
export function chooseVisibilityFor(
  session: PersonSession,
  input: { organizerId: string; visibility: IncomeVisibility },
  options: SplitOptions = {},
): Promise<Result<{ visibility: IncomeVisibility }>> {
  return runSplit(session, options, (deps) => chooseVisibility(input, deps));
}

/** F6: "Parar de usar minha renda", after the confirmation. */
export function withdrawConsentFor(
  session: PersonSession,
  input: { organizerId: string },
  options: SplitOptions = {},
): Promise<Result<{ frozenMonths: number }>> {
  return runSplit(session, options, (deps) => withdrawConsent(input, deps));
}
