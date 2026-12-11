// Composition of the U4 use cases of intent 261206 for the screens (server only): the starting
// wealth and the welcome (F2, F3), the blocks of the panel (F4 to F7), the Pendências (F8) and the
// top of the organizer (F9). Every call opens the person's transaction (path 1) and builds the
// ports over that `tx`; none takes a person (BR8.1) and none uses a service key.
// - The month computation is shared by the blocks of one request through React's cache(), keyed
//   by the session and the month: nothing outlives the request (NFR1.36, NFR9.1). Under it, the
//   stored monthly summary of ADR-012 keeps the past months, invalidated by the database in the
//   same command as each change.
// - Each block is logged and measured as dashboard.read with its `block` (NFR7.18). A sum outside
//   the safe integer range or a check that does not close writes balance.overflow or
//   balance.sum_mismatch with the month and the organizer ids, never a value, and the block fails
//   with the request's correlation id (NFR7.19, NFR3.32).
import { cache } from "react";
import type { CardInviteV1 } from "@/cards/contracts/cards-port.v1";
import type { CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import type { ExpenseViewV2, PaidWithBenefitV2 } from "@/ledger/contracts/ledger-port.v2";
import type { WaitingSplitV1 } from "@/income-split/contracts/income-split-port.v1";
import type { OrganizerSummaryV1 } from "@/organizers/contracts/organizers-port.v1";
import {
  BalanceOverflow,
  BalanceSumMismatch,
  breakdownOf,
  expenseLinesOf,
  type MonthComputation,
} from "@/personal-balance/application/month-computation";
import type {
  MonthBalanceV1,
  MonthExpenseLineV1,
  StartingWealthV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import { joinCategories, type JoinedCategory } from "@/personal-balance/domain/category-key";
import { balanceEmptyState, shouldShowWelcome } from "@/personal-balance/domain/welcome";
import {
  type PersonSession,
  type PersonTransactionOptions,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { type DashboardBlock, writeLog } from "@/platform/log/logger";
import { correlationIdFrom, observe, UnexpectedError } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { addCents } from "@/shared-kernel/money";
import { monthOf } from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";
import { balanceDepsFor, type BalanceServices } from "./personal-balance-deps";
import { servicesFor, type Services } from "./use-cases";

/** NFR7.18, NFR7.19, ADR-012: the codes of U4, as in OVERVIEW_ROUTES. */
export const BALANCE_ROUTES = {
  setStartingWealth: "starting_wealth.set",
  deferWelcome: "welcome.defer",
  dashboard: "dashboard.read",
  sumMismatch: "balance.sum_mismatch",
  overflow: "balance.overflow",
  summarySaveFailed: "balance.summary_save_failed",
} as const;

export interface BalanceOptions {
  now?: Date;
  correlationId?: string;
  /** Injected by the integration tests. */
  database?: PersonTransactionOptions["database"];
}

function runBalance<T>(
  session: PersonSession,
  options: BalanceOptions,
  work: (balance: BalanceServices, services: Services) => Promise<T>,
): Promise<T> {
  return withPersonTransaction(
    session,
    (tx) => {
      const services = servicesFor(tx, session.personId, options.correlationId);
      return work(balanceDepsFor(tx, services, options), services);
    },
    { database: options.database },
  );
}

/**
 * NFR7.19: a balance defect becomes one error line with the month and the organizers, never a
 * value, and an UnexpectedError with the request's correlation id. Anything else is passed on.
 */
export function reportBalanceDefect(error: unknown, correlationId: string): unknown {
  if (!(error instanceof BalanceOverflow) && !(error instanceof BalanceSumMismatch)) return error;
  writeLog({
    level: "error",
    correlationId,
    route: error instanceof BalanceOverflow ? BALANCE_ROUTES.overflow : BALANCE_ROUTES.sumMismatch,
    outcome: "unexpected",
    errorType: error.name,
    durationMs: 0,
    month: error.month,
    organizerIds: error.organizerIds.slice(0, 20),
  });
  return new UnexpectedError(correlationId, { cause: error });
}

/**
 * The month computation of one request, shared by its blocks (NFR1.36): React's cache() keeps it
 * only while the request lasts, keyed by the person, the device session and the month.
 */
const computeMonthCached = cache(
  (personId: string, sessionId: string, month: string, correlationId: string) =>
    runBalance({ personId, sessionId }, { correlationId }, async (balance) => {
      try {
        return await balance.personalBalance.computeMonth(month);
      } catch (error) {
        throw reportBalanceDefect(error, correlationId);
      }
    }),
);

/** F5: the month computation of the request (BR4.1 to BR4.3). */
export function computeMonthFor(
  session: PersonSession,
  month: string,
  options: BalanceOptions = {},
): Promise<Result<MonthComputation>> {
  const correlationId = correlationIdFrom(options.correlationId);
  if (options.now || options.database) {
    // The tests' clock or database: never shared through the request memory.
    return runBalance(session, { ...options, correlationId }, async (balance) => {
      try {
        return await balance.personalBalance.computeMonth(month);
      } catch (error) {
        throw reportBalanceDefect(error, correlationId);
      }
    });
  }
  return computeMonthCached(session.personId, session.sessionId, month, correlationId);
}

function outcomeOf<T>(result: Result<T>): string {
  return result.ok ? "ok" : result.error.code;
}

/** NFR7.18: one dashboard.read line per block, whatever its outcome. */
function readBlock<T>(
  block: DashboardBlock,
  options: BalanceOptions,
  work: (correlationId: string) => Promise<Result<T>>,
): Promise<Result<T>> {
  const correlationId = correlationIdFrom(options.correlationId);
  return observe(
    BALANCE_ROUTES.dashboard,
    correlationId,
    async () => {
      try {
        return await work(correlationId);
      } catch (error) {
        throw reportBalanceDefect(error, correlationId);
      }
    },
    outcomeOf,
    { fields: { block } },
  );
}

// --- F1, F2, F3: where she lands, the welcome and the starting wealth ---------------------------

/** F1 (BR2.1): whether the welcome shows, read after the acceptance (BR2.2). */
export function shouldShowWelcomeFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<boolean> {
  return runBalance(session, options, async (balance, services) => {
    const [sources, wealth, welcome] = await Promise.all([
      balance.income.listMySources(),
      balance.personalBalance.getStartingWealth(),
      services.account.getWelcomeState(),
    ]);
    // Unreadable facts never hold her at the welcome: the panel shows its own states.
    if (!sources.ok || !wealth.ok || !welcome.ok) return false;
    return shouldShowWelcome({
      hasAnySource: sources.value.length > 0,
      hasStartingWealth: wealth.value !== null,
      welcomeDeferredAt: welcome.value.deferredAt ? new Date(welcome.value.deferredAt) : null,
    });
  });
}

/** F2 (BR2.3): "Fazer depois"; the mark is written once and never cleared. */
export function deferWelcomeFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<void>> {
  return runBalance(session, options, (_balance, services) => services.account.deferWelcome());
}

/** F3 (R3): the Patrimônio section of Perfil > Rendimentos. */
export function loadStartingWealthFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<StartingWealthV1 | null>> {
  return runBalance(session, options, (balance) => balance.personalBalance.getStartingWealth());
}

/** F3 (BR1.1, BR1.2): the first write fixes the start month; the next ones change the value. */
export function setStartingWealthFor(
  session: PersonSession,
  input: { amountCents: number },
  options: BalanceOptions = {},
): Promise<Result<StartingWealthV1 & { created: boolean }>> {
  return runBalance(session, options, (balance) =>
    balance.personalBalance.setStartingWealth(input.amountCents),
  );
}

// --- F4: the blocks of the panel -----------------------------------------------------------------

export type BalanceBlockData =
  /** BR2.4: no source and no starting wealth ([Começar]) or a source without it ([Informar]). */
  | { state: "start" | "wealth" }
  /** BR1.3: a month before the start. */
  | { state: "before-start"; startMonth: string }
  | {
      state: "balance";
      balance: MonthBalanceV1;
      startMonth: string;
      /** The names of her active organizers named by the "parcial" lines (BR4.3). */
      organizerNames: Record<string, string>;
      /**
       * Intent 261206, U6 (BR2.3, F8): the balance plus the boxes, only in the current month;
       * absent in another month, or when it could not be read (the balance still shows).
       */
      totalWealthCents?: number;
    };

/** F4.3: the balance block. */
export function loadBalanceBlock(
  session: PersonSession,
  month: string,
  options: BalanceOptions = {},
): Promise<Result<BalanceBlockData>> {
  return readBlock<BalanceBlockData>("balance", options, async (correlationId) => {
    const computation = await computeMonthFor(session, month, { ...options, correlationId });
    if (!computation.ok) return computation;
    const { wealth, balance } = computation.value;
    if (!wealth) {
      const sources = await runBalance(session, options, (b) => b.income.listMySources());
      if (!sources.ok) return sources;
      const state = balanceEmptyState({
        hasAnySource: sources.value.length > 0,
        hasStartingWealth: false,
      });
      return ok({ state: state ?? "start" });
    }
    if (!balance) return ok({ state: "before-start" as const, startMonth: wealth.startMonth });
    // BR4.3: the "parcial" lines name the organizers she still reads; a left one stays unnamed.
    const organizerNames: Record<string, string> = {};
    if (balance.partial.length > 0) {
      const mine = await runBalance(session, options, (_b, s) => s.organizers.listMyOrganizers());
      if (mine.ok) for (const o of mine.value) organizerNames[o.organizerId] = o.name;
    }
    // U6 (BR2.3): the total wealth only in the current month (Q4 of U6), the formula of
    // getTotalWealth over the computation the block already has, so the month is not computed
    // twice (NFR1.40, NFR1.62): the closing plus the total of the boxes.
    let totalWealthCents: number | undefined;
    if (month === currentMonth(options.now)) {
      const boxes = await runBalance(session, options, (b) => b.savings.getBoxesTotal());
      const total = boxes.ok ? addCents(balance.closingCents, boxes.value.totalCents) : null;
      if (total?.ok) totalWealthCents = total.cents;
    }
    return ok({
      state: "balance" as const,
      balance,
      startMonth: wealth.startMonth,
      organizerNames,
      ...(totalWealthCents === undefined ? {} : { totalWealthCents }),
    });
  });
}

export interface OrganizerBlockRow {
  organizerId: string;
  /** Null for an organizer she left: the screen names it generically (BR3.3). */
  name: string | null;
  kind: "personal" | "shared" | null;
  myShareCents: number;
  left: boolean;
  partial: boolean;
}

export interface OrganizersBlockData {
  rows: OrganizerBlockRow[];
  /** BR5.2: the Soma, equal to her part of the month's expenses. */
  totalCents: number;
}

/** F4.5 (BR5.2): "Gastos por organizador", also without a balance in the month (BR4.6). */
export function loadOrganizersBlock(
  session: PersonSession,
  month: string,
  options: BalanceOptions = {},
): Promise<Result<OrganizersBlockData>> {
  return readBlock("organizers", options, async (correlationId) => {
    const computation = await computeMonthFor(session, month, { ...options, correlationId });
    if (!computation.ok) return computation;
    // BR1.3, BR4.6: without a starting wealth or before its start, the month's part still shows.
    const mine = await runBalance(session, options, (_b, s) => s.organizers.listMyOrganizers());
    if (!mine.ok) return mine;
    const byId = new Map(mine.value.map((o) => [o.organizerId, o]));
    const breakdown = breakdownOf(computation.value, [...byId.keys()]);
    const partial = new Set(
      computation.value.organizers.filter((o) => o.partial.length > 0).map((o) => o.organizerId),
    );
    return ok({
      rows: breakdown.byOrganizer.map((row) => ({
        organizerId: row.organizerId,
        name: row.left ? null : (byId.get(row.organizerId)?.name ?? null),
        kind: row.left ? null : (byId.get(row.organizerId)?.kind ?? null),
        myShareCents: row.myShareCents,
        left: row.left,
        partial: partial.has(row.organizerId),
      })),
      totalCents: computation.value.myExpensesCents,
    });
  });
}

/** F4.6, F6 (BR5.3, BR3.7): "Gastos por categoria", joined by name. */
export function loadCategoriesBlock(
  session: PersonSession,
  month: string,
  options: BalanceOptions = {},
): Promise<Result<JoinedCategory[]>> {
  return readBlock("categories", options, async (correlationId) => {
    const computation = await computeMonthFor(session, month, { ...options, correlationId });
    if (!computation.ok) return computation;
    return runBalance(session, options, async (_b, services) => {
      const mine = await services.organizers.listMyOrganizers();
      if (!mine.ok) return mine;
      const active = mine.value.map((o) => o.organizerId);
      const breakdown = breakdownOf(computation.value, active);
      const names = await categoryNames(services, breakdown.byCategory);
      if (!names.ok) return names;
      const left = new Set(breakdown.byOrganizer.filter((o) => o.left).map((o) => o.organizerId));
      return ok(joinCategories(breakdown.byCategory, names.value, left));
    });
  });
}

async function categoryNames(
  services: Services,
  rows: readonly { categoryId: string | null; organizerId: string }[],
): Promise<Result<Map<string, string>>> {
  const byOrganizer = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!row.categoryId) continue;
    const ids = byOrganizer.get(row.organizerId) ?? new Set<string>();
    ids.add(row.categoryId);
    byOrganizer.set(row.organizerId, ids);
  }
  const names = new Map<string, string>();
  for (const [organizerId, ids] of byOrganizer) {
    const read = await services.categories.getCategoryNames(organizerId, [...ids]);
    if (!read.ok) return read;
    for (const category of read.value as CategoryNameV1[]) {
      names.set(category.categoryId, category.name);
    }
  }
  return ok(names);
}

export interface ExpenseLineView extends MonthExpenseLineV1 {
  organizerName: string | null;
  categoryName: string | null;
  /** The label of the named member, for "Só de [Nome]". */
  ownerLabel: string | null;
  /** Whether she can open the expense (an active organizer, F7.4). */
  editable: boolean;
  /** Intent 261206, U7 (BR2.5): the "Pago com", masked for her; absent or null when none. */
  paidWith?: PaidWithBenefitV2;
}

/** F4.7, F7 (BR5.4, BR5.5): the month's expenses with what counts for her, newest first. */
export function loadMonthExpensesFor(
  session: PersonSession,
  month: string,
  options: BalanceOptions & { block?: boolean } = {},
): Promise<Result<ExpenseLineView[]>> {
  const run = async (correlationId: string): Promise<Result<ExpenseLineView[]>> => {
    const computation = await computeMonthFor(session, month, { ...options, correlationId });
    if (!computation.ok) return computation;
    return runBalance(session, options, async (balance, services) => {
      const expenses = await services.ledger.listMyMonthExpenses(computation.value.month);
      if (!expenses.ok) return expenses;
      const viewers = await balance.personalBalance.viewersOf(
        expenses.value.map((e: ExpenseViewV2) => e.organizerId),
      );
      const lines = expenseLinesOf(computation.value, expenses.value, viewers);
      const mine = await services.organizers.listMyOrganizers();
      if (!mine.ok) return mine;
      const organizerNames = new Map(mine.value.map((o) => [o.organizerId, o.name]));
      const names = await categoryNames(services, lines);
      if (!names.ok) return names;
      const labels = await ownerLabels(services, lines);
      // Intent 261206, U7 (BR2.5): the "Pago com" of each expense, already masked by the Ledger.
      const paidWith = new Map(
        expenses.value.map((e: ExpenseViewV2) => [e.transactionId, e.paidWithBenefit ?? null]),
      );
      return ok(
        lines.map((line) => ({
          ...line,
          organizerName: organizerNames.get(line.organizerId) ?? null,
          categoryName: line.categoryId ? (names.value.get(line.categoryId) ?? null) : null,
          ownerLabel: line.ownerMembershipId ? (labels.get(line.ownerMembershipId) ?? null) : null,
          editable: line.transactionId !== null && organizerNames.has(line.organizerId),
          paidWith: line.transactionId ? (paidWith.get(line.transactionId) ?? null) : null,
        })),
      );
    });
  };
  if (options.block === false) return run(correlationIdFrom(options.correlationId));
  return readBlock("expenses", options, run);
}

async function ownerLabels(
  services: Services,
  lines: readonly MonthExpenseLineV1[],
): Promise<Map<string, string>> {
  const byOrganizer = new Map<string, Set<string>>();
  for (const line of lines) {
    if (!line.ownerMembershipId) continue;
    const ids = byOrganizer.get(line.organizerId) ?? new Set<string>();
    ids.add(line.ownerMembershipId);
    byOrganizer.set(line.organizerId, ids);
  }
  const labels = new Map<string, string>();
  for (const [organizerId, ids] of byOrganizer) {
    const read = await services.organizers.getMembershipLabels(organizerId, [...ids]);
    if (!read.ok) continue;
    for (const label of read.value) labels.set(label.membershipId, label.label);
  }
  return labels;
}

// --- F8: the Pendências ------------------------------------------------------------------------

export interface PendingExpenseView extends ExpenseViewV2 {
  organizerName: string | null;
  authorLabel: string | null;
  ownerLabel: string | null;
}

export interface PendingData {
  toConfirm: PendingExpenseView[];
  refused: PendingExpenseView[];
  /**
   * BR6.3: one item per organizer where something of hers is missing, with the months and what is
   * missing (her income leads to Perfil > Rendimentos, her consent to the Divisão).
   */
  waiting: {
    organizerId: string;
    organizerName: string | null;
    months: string[];
    missing: ("income" | "consent")[];
  }[];
  /** Intent 261206, U5 (F5, NFR2.29): the card invitations waiting for her answer. */
  cardInvites: CardInviteV1[];
}

/** F8 (BR6.1 to BR6.3): the lists of the Pendências, in one transaction. */
export function loadPendingFor(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<PendingData>> {
  return runBalance(session, options, async (balance, services) => {
    const range = await balance.personalBalance.waitingRange();
    const [toConfirm, refused, waiting, mine, cardInvites] = await Promise.all([
      services.ledger.listMyPendingConfirmations(),
      services.ledger.listMyRefusedExpenses(),
      balance.incomeSplit.listWaitingSplits(range.from, range.to),
      services.organizers.listMyOrganizers(),
      services.cards.listMyCardInvites(),
    ]);
    if (!toConfirm.ok) return toConfirm;
    if (!refused.ok) return refused;
    if (!waiting.ok) return waiting;
    if (!mine.ok) return mine;
    if (!cardInvites.ok) return cardInvites;
    const organizerNames = new Map(mine.value.map((o) => [o.organizerId, o.name]));
    const labels = await expenseLabels(services, [...toConfirm.value, ...refused.value]);
    const view = (e: ExpenseViewV2): PendingExpenseView => ({
      ...e,
      organizerName: organizerNames.get(e.organizerId) ?? null,
      authorLabel: labels.get(e.authorMembershipId) ?? null,
      ownerLabel:
        e.ownership?.kind === "member" ? (labels.get(e.ownership.ownerMembershipId) ?? null) : null,
    });
    return ok({
      toConfirm: toConfirm.value.map(view),
      refused: refused.value.map(view),
      waiting: waitingByOrganizer(waiting.value, organizerNames),
      cardInvites: cardInvites.value,
    });
  });
}

/** BR6.3: only the waiting months where she is among the missing ones, grouped by organizer. */
export function waitingByOrganizer(
  waiting: readonly WaitingSplitV1[],
  organizerNames: ReadonlyMap<string, string>,
): PendingData["waiting"] {
  const byOrganizer = new Map<string, { months: string[]; missing: Set<"income" | "consent"> }>();
  for (const item of waiting) {
    const mine = item.missingMembers.filter((m) => m.isCaller);
    if (mine.length === 0) continue;
    const entry = byOrganizer.get(item.organizerId) ?? { months: [], missing: new Set() };
    entry.months.push(item.month);
    for (const m of mine) entry.missing.add(m.reason === "no-income" ? "income" : "consent");
    byOrganizer.set(item.organizerId, entry);
  }
  return [...byOrganizer].map(([organizerId, entry]) => ({
    organizerId,
    organizerName: organizerNames.get(organizerId) ?? null,
    months: [...entry.months].sort(),
    missing: (["income", "consent"] as const).filter((m) => entry.missing.has(m)),
  }));
}

async function expenseLabels(
  services: Services,
  expenses: readonly ExpenseViewV2[],
): Promise<Map<string, string>> {
  const byOrganizer = new Map<string, Set<string>>();
  for (const e of expenses) {
    const ids = byOrganizer.get(e.organizerId) ?? new Set<string>();
    ids.add(e.authorMembershipId);
    if (e.ownership?.kind === "member") ids.add(e.ownership.ownerMembershipId);
    byOrganizer.set(e.organizerId, ids);
  }
  const labels = new Map<string, string>();
  for (const [organizerId, ids] of byOrganizer) {
    const read = await services.organizers.getMembershipLabels(organizerId, [...ids]);
    if (!read.ok) continue;
    for (const label of read.value) labels.set(label.membershipId, label.label);
  }
  return labels;
}

/** F4.4 (BR6.6): the counts of the panel's Pendências block, in text. */
export function loadPendingBlock(
  session: PersonSession,
  options: BalanceOptions = {},
): Promise<Result<{ toConfirm: number; refused: number; waiting: number; cardInvites: number }>> {
  return readBlock("pending", options, async () => {
    const pending = await loadPendingFor(session, options);
    if (!pending.ok) return pending;
    return ok({
      toConfirm: pending.value.toConfirm.length,
      refused: pending.value.refused.length,
      waiting: pending.value.waiting.length,
      cardInvites: pending.value.cardInvites.length,
    });
  });
}

// --- F9: the top of the organizer ------------------------------------------------------------

export interface OrganizerTopData {
  /** "Saídas do mês" (MonthlyOverview V2; BR7.2). */
  expenseCents: number;
  /** BR7.4: what was left out of the total (pending and refused). */
  outsideTotalCents: number;
  /** BR7.1: only in a shared organizer. */
  myShare: { myShareCents: number; partial: boolean } | null;
}

/** F9 (BR7.1 to BR7.4): the top of /inicio and /resumo. */
export async function loadOrganizerTopFor(
  session: PersonSession,
  organizer: Pick<OrganizerSummaryV1, "organizerId" | "kind">,
  month: string,
  options: BalanceOptions = {},
): Promise<Result<OrganizerTopData>> {
  const correlationId = correlationIdFrom(options.correlationId);
  // The computation first, in its own transaction: never one transaction inside another.
  let myShare: OrganizerTopData["myShare"] = null;
  if (organizer.kind === "shared") {
    const computation = await computeMonthFor(session, month, { ...options, correlationId });
    if (computation.ok && computation.value.balance) {
      const share = computation.value.organizers.find(
        (o) => o.organizerId === organizer.organizerId,
      );
      myShare = {
        myShareCents: share?.myShareCents ?? 0,
        partial: (share?.partial.length ?? 0) > 0,
      };
    }
  }
  return runBalance(session, { ...options, correlationId }, async (balance) => {
    const totals = await balance.monthlyOverview.getMonthExpenseTotals(
      [organizer.organizerId],
      month,
    );
    if (!totals.ok) return totals;
    const total = totals.value[0];
    return ok({
      expenseCents: total?.expenseCents ?? 0,
      outsideTotalCents: total?.outsideTotalCents ?? 0,
      myShare,
    });
  });
}

/** The current month in São Paulo, for the panel's default (BR5.6). */
export function currentMonth(now = new Date()): string {
  return monthOf(now);
}
