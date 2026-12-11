// PersonalBalance application: PersonalBalancePortV1 (contract 5 of intent 261206, U4), bound to
// the caller (BR8.1): no operation takes a person, so the balance and the starting wealth are
// always her own. The composition (src/app/_server/personal-balance-use-cases.ts) opens the
// person's transaction and builds the port over that `tx`; the unit tests build it over the
// in-memory doubles. One port instance keeps each month it computed, so the blocks read through
// the same port never repeat the three range reads (NFR1.36); nothing outlives the instance.
import type {
  MonthBalanceV1,
  PersonalBalancePortV1,
  StartingWealthV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import {
  checkBalanceMonth,
  validateStartingWealth,
} from "@/personal-balance/domain/starting-wealth";
import type { LedgerPortV2, MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { OrganizersPortV1 } from "@/organizers/contracts/organizers-port.v1";
import type { StartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import { usableStoredMonths } from "@/personal-balance/domain/summary";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { SavingsPortV1 } from "@/savings/contracts/savings-port.v1";
import { addCents } from "@/shared-kernel/money";
import { addMonths, monthDistance, monthOf } from "@/shared-kernel/month-ref";
import { notFound, ok, validation } from "@/shared-kernel/result";
import {
  BalanceOverflow,
  breakdownOf,
  checkPanelMonth,
  computeMonth,
  expenseLinesOf,
  type MonthComputation,
  type MonthComputationDeps,
} from "./month-computation";

export interface PersonalBalanceDeps extends Omit<
  MonthComputationDeps,
  "wealth" | "ledger" | "savings"
> {
  wealth: StartingWealthRepository;
  ledger: Pick<LedgerPortV2, "getMyShareInputs" | "listMyMonthExpenses">;
  organizers: Pick<OrganizersPortV1, "listMyOrganizers" | "requireActiveMembership">;
  /** U6 (contract 8): the movements of each month and the total of the boxes. */
  savings?: Pick<SavingsPortV1, "getMonthlyMovements" | "getBoxesTotal">;
}

/** U6 (BR2.3, Q4): the total wealth exists only in the current month. */
export const MONTH_NOT_CURRENT = "month.notCurrent";

/** The port plus the month computation the composition shares among the blocks (NFR1.36). */
export interface PersonalBalancePort extends PersonalBalancePortV1 {
  computeMonth(month: MonthRef): Promise<Result<MonthComputation>>;
  /** Her membership in each of the given active organizers, for the marks of BR5.4. */
  viewersOf(organizerIds: readonly string[]): Promise<Map<string, string>>;
  /**
   * NFR1.37, ADR-012: the months where the Pendências look for a split waiting for the caller,
   * up to the current month. Without a starting wealth, only the current month; with one, from
   * the oldest stored month whose split was waiting, or from the first month not stored.
   */
  waitingRange(): Promise<{ from: MonthRef; to: MonthRef }>;
}

/** BR4.6: no starting wealth, no balance. */
export const NO_STARTING_WEALTH = "startingWealth.not_found";

export function createPersonalBalancePort(deps: PersonalBalanceDeps): PersonalBalancePort {
  const now = () => (deps.now ?? (() => new Date()))();
  let wealthRead: Promise<StartingWealthV1 | null> | null = null;
  const computations = new Map<string, Promise<Result<MonthComputation>>>();

  function readWealth(): Promise<StartingWealthV1 | null> {
    wealthRead ??= deps.wealth.find();
    return wealthRead;
  }

  function computeOnce(month: MonthRef): Promise<Result<MonthComputation>> {
    let computation = computations.get(month);
    if (!computation) {
      computation = readWealth().then((wealth) => computeMonth(deps, month, { wealth }));
      computations.set(month, computation);
    }
    return computation;
  }

  async function viewersOf(organizerIds: readonly string[]): Promise<Map<string, string>> {
    const viewers = new Map<string, string>();
    for (const organizerId of new Set(organizerIds)) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (membership.ok) viewers.set(organizerId, membership.value.membershipId);
    }
    return viewers;
  }

  /** F5: NOT_FOUND without a starting wealth; month.beforeStart without reading anything else. */
  async function getMonthBalance(month: MonthRef): Promise<Result<MonthBalanceV1>> {
    const format = checkPanelMonth(month, now());
    if (!format.ok) return format;
    const wealth = await readWealth();
    if (!wealth) return notFound(NO_STARTING_WEALTH);
    const checked = checkBalanceMonth(month, wealth.startMonth, now());
    if (!checked.ok) return checked;
    const computation = await computeOnce(checked.value);
    if (!computation.ok) return computation;
    // The month is at or after the start, so the balance exists.
    return computation.value.balance ? ok(computation.value.balance) : notFound(NO_STARTING_WEALTH);
  }

  async function waitingRange(): Promise<{ from: MonthRef; to: MonthRef }> {
    const current = monthOf(now());
    const wealth = await readWealth();
    if (!wealth || monthDistance(wealth.startMonth, current) < 0) {
      return { from: current, to: current };
    }
    if (!deps.summary) return { from: wealth.startMonth, to: current };
    const summary = await deps.summary.read(current);
    const stored = usableStoredMonths(summary.months, wealth.startMonth, current);
    const firstWaiting = stored.find((m) => m.organizers.some((o) => o.splitStatus === "waiting"));
    const from = firstWaiting?.month ?? addMonths(wealth.startMonth, stored.length);
    return { from, to: current };
  }

  return {
    computeMonth: computeOnce,
    viewersOf,
    waitingRange,
    getMonthBalance,

    async getStartingWealth() {
      return ok(await readWealth());
    },

    /** F3, BR1.1, BR1.2: the first write fixes the start month; the next ones change the value. */
    async setStartingWealth(amountCents) {
      const valid = validateStartingWealth(amountCents);
      if (!valid.ok) return valid;
      const saved = await deps.wealth.save(valid.value);
      wealthRead = Promise.resolve({
        amountCents: saved.amountCents,
        startMonth: saved.startMonth,
      });
      computations.clear();
      return ok(saved);
    },

    async getMyMonthBreakdown(month) {
      const computation = await computeOnce(month);
      if (!computation.ok) return computation;
      const mine = await deps.organizers.listMyOrganizers();
      if (!mine.ok) return mine;
      return ok(
        breakdownOf(
          computation.value,
          mine.value.map((o) => o.organizerId),
        ),
      );
    },

    async getMyMonthExpenses(month) {
      const computation = await computeOnce(month);
      if (!computation.ok) return computation;
      const expenses = await deps.ledger.listMyMonthExpenses(computation.value.month);
      if (!expenses.ok) return expenses;
      const viewers = await viewersOf(expenses.value.map((e) => e.organizerId));
      return ok(expenseLinesOf(computation.value, expenses.value, viewers));
    },

    /** F9, BR7.1: NOT_FOUND unless an active member; partial while its split waits. */
    async getMyOrganizerShare(organizerId, month) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      const computation = await computeOnce(month);
      if (!computation.ok) return computation;
      const share = computation.value.organizers.find((o) => o.organizerId === organizerId);
      return ok({
        myShareCents: share?.myShareCents ?? 0,
        partial: (share?.partial.length ?? 0) > 0,
      });
    },

    /**
     * U6 (BR2.3, FR14.5; Q4): only the current month, the closing balance plus the current value
     * of every box. Another month is VALIDATION month.notCurrent: no history of the box values is
     * kept. A sum outside the safe integer range is a defect (BalanceOverflow).
     */
    async getTotalWealth(month) {
      const format = checkPanelMonth(month, now());
      if (!format.ok) return format;
      if (month !== monthOf(now())) return validation("month", MONTH_NOT_CURRENT);
      const balance = await getMonthBalance(month);
      if (!balance.ok) return balance;
      const boxes = deps.savings ? await deps.savings.getBoxesTotal() : ok({ totalCents: 0 });
      if (!boxes.ok) return boxes;
      const total = addCents(balance.value.closingCents, boxes.value.totalCents);
      if (!total.ok) throw new BalanceOverflow(month, []);
      return ok({ totalCents: total.cents });
    },
  };
}
