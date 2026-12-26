// PersonalIncome application: PersonalIncomePortV1 (contract 1 of intent 261206, U1), bound to
// the person of the transaction. The composition (src/app/_server/personal-income-use-cases.ts)
// opens withPersonTransaction and builds the port over that `tx`; the unit tests build it over
// the in-memory repository. Every operation answers only the caller's own sources (ADR-016,
// BR5.1): a source of another person is NOT_FOUND, the same answer as a missing one.
//
// The writes take the per-person lock before reading what they check (BR2.8), so two creations
// at the same time never pass the limit of 20 open sources together (BR1.4).
//
// U2 adds the month adjustments and the one-off incomes. The save of R4 validates every line
// before touching the database, then takes the lock once, reads the sources of its lines with the
// default in force in one query and writes the adjustments in at most two statements (BR1.7,
// BR1.8, NFR1.18): a failure writes nothing. A one-off income takes no lock (BR2.4, NFR3.10).
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type {
  IncomeSourceV1,
  MonthIncomeV1,
  PersonalIncomePortV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import {
  ADJUSTMENT_REASONS,
  amountInForce,
  checkChangeable,
  checkSourceLimit,
  endMonthFor,
  INCOME_SOURCE_REASONS,
  type IncomeSource,
  type IncomeSourceAmount,
  type MonthIncomeChange,
  monthIncome,
  monthTotals,
  planMonthSave,
  sourceNotFound,
  validateMonthChanges,
  validateSourceAmount,
  validateSourceName,
  validateStartMonth,
} from "@/personal-income/domain/income-source";
import { oneOffNotFound, validateOneOff } from "@/personal-income/domain/one-off";
import type { IncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  civilDateInSaoPaulo,
  isMonthRef,
  monthDistance,
  monthOf,
  monthRange,
} from "@/shared-kernel/month-ref";
import { fail, isUuid, ok, validation } from "@/shared-kernel/result";

/** The longest range of getMonthlyIncomeTotals: 10 years of months, as the Ledger's. */
export const MAX_INCOME_RANGE_MONTHS = 120;

export interface PersonalIncomeDeps {
  sources: IncomeSourceRepository;
  now?: () => Date;
}

/**
 * The amount shown for a source: the one in force in the current month; for a source that has
 * not started yet or already ended, the one in force in its last month that counts.
 */
function currentDefaultOf(
  source: IncomeSource,
  amounts: readonly IncomeSourceAmount[],
  currentMonth: MonthRef,
): number {
  const inForce = amountInForce(source, amounts, currentMonth);
  if (inForce !== null) return inForce;
  const last = source.endMonth ?? source.startMonth;
  return amountInForce(source, amounts, last) ?? 0;
}

function viewOf(
  source: IncomeSource,
  amounts: readonly IncomeSourceAmount[],
  currentMonth: MonthRef,
): IncomeSourceV1 {
  return {
    sourceId: source.sourceId,
    name: source.name,
    startMonth: source.startMonth,
    endMonth: source.endMonth,
    currentDefaultCents: currentDefaultOf(source, amounts, currentMonth),
  };
}

/**
 * The answer of a one-line save, as adjustMonth and clearAdjustment give it: NOT_FOUND without a
 * line; a VALIDATION on the field it is about (the amount or the month).
 */
function oneLine(result: Result<void>): Result<void> {
  if (result.ok) return result;
  if (result.error.code === "NOT_FOUND") return sourceNotFound();
  const reason = result.error.reason;
  return validation(reason === ADJUSTMENT_REASONS.amount ? "amountCents" : "month", reason);
}

export function createPersonalIncomePort(deps: PersonalIncomeDeps): PersonalIncomePortV1 {
  const { sources } = deps;
  const now = () => (deps.now ?? (() => new Date()))();
  const currentMonth = () => monthOf(now());

  /** F2 of U2 (BR1.1–BR1.9): the lines changed in R4, all or nothing. */
  async function saveMonthIncome(
    month: unknown,
    raw: readonly { sourceId: unknown; amountCents: unknown }[],
  ): Promise<Result<void>> {
    const valid = validateMonthChanges(month, raw);
    if (!valid.ok) return valid;
    const lines: MonthIncomeChange[] = valid.value.lines;
    if (lines.length === 0) return ok(undefined);
    const malformed = lines.findIndex((line) => !isUuid(line.sourceId));
    if (malformed >= 0) {
      return fail("NOT_FOUND", INCOME_SOURCE_REASONS.notFound, [
        { field: `lines.${malformed}`, reason: INCOME_SOURCE_REASONS.notFound },
      ]);
    }
    await sources.lockMine();
    const read = await sources.sourcesWithDefault(
      valid.value.month,
      lines.map((l) => l.sourceId),
    );
    const found = new Map(read.map((r) => [r.source.sourceId, r]));
    const plan = planMonthSave(valid.value.month, lines, found, currentMonth());
    if (!plan.ok) return plan;
    await sources.upsertAdjustments(valid.value.month, plan.value.upserts);
    await sources.deleteAdjustments(valid.value.month, plan.value.clears);
    return ok(undefined);
  }

  /** The person's source after a write, as the port shows it. */
  async function readView(sourceId: string): Promise<Result<IncomeSourceV1>> {
    const all = await sources.listMine();
    const source = all.sources.find((s) => s.sourceId === sourceId);
    return source ? ok(viewOf(source, all.amounts, currentMonth())) : sourceNotFound();
  }

  return {
    async listMySources() {
      const all = await sources.listMine();
      const month = currentMonth();
      return ok(all.sources.map((s) => viewOf(s, all.amounts, month)));
    },

    /** F1, BR1.1–BR1.4: the source and its first amount row, from the start month. */
    async createSource(input) {
      const name = validateSourceName(input.name);
      if (!name.ok) return name;
      const amount = validateSourceAmount(input.defaultCents);
      if (!amount.ok) return amount;
      const month = currentMonth();
      const startMonth = validateStartMonth(input.startMonth, month);
      if (!startMonth.ok) return startMonth;
      await sources.lockMine();
      const limit = checkSourceLimit(await sources.countOpen(month));
      if (!limit.ok) return limit;
      const created = await sources.create({
        name: name.value,
        startMonth: startMonth.value,
        amountCents: amount.value,
      });
      return ok({ ...created, currentDefaultCents: amount.value });
    },

    /** F2, BR1.6: the new default from the current month on; one row per source and month. */
    async changeSourceDefault(sourceId, defaultCents) {
      if (!isUuid(sourceId)) return sourceNotFound();
      const amount = validateSourceAmount(defaultCents);
      if (!amount.ok) return amount;
      await sources.lockMine();
      const source = await sources.findMine(sourceId);
      if (!source) return sourceNotFound();
      const month = currentMonth();
      const changeable = checkChangeable(source, month);
      if (!changeable.ok) return changeable;
      // A source starting after the current month changes from its own start.
      const fromMonth = source.startMonth > month ? source.startMonth : month;
      if (!(await sources.setAmount(sourceId, fromMonth, amount.value))) return sourceNotFound();
      return readView(sourceId);
    },

    /** F3, BR1.7: counts until the month before `fromMonth`; ending again moves the end. */
    async endSource(sourceId, fromMonth) {
      if (!isUuid(sourceId)) return sourceNotFound();
      await sources.lockMine();
      const source = await sources.findMine(sourceId);
      if (!source) return sourceNotFound();
      const endMonth = endMonthFor(source, fromMonth);
      if (!endMonth.ok) return endMonth;
      if (!(await sources.setEnd(sourceId, endMonth.value))) return sourceNotFound();
      return ok(undefined);
    },

    /** F4, BR1.8: the source and all its amounts; frozen months keep what they stored. */
    async deleteSource(sourceId) {
      if (!isUuid(sourceId)) return sourceNotFound();
      return (await sources.delete(sourceId)) ? ok(undefined) : sourceNotFound();
    },

    /**
     * F5 of U1 with U2 (BR1.5, BR2.6): the sources in force in the month with the adjustment of
     * the month and the one-off incomes dated in it; the split income and the total.
     */
    async getMonthIncome(month): Promise<Result<MonthIncomeV1>> {
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      const all = await sources.listMine();
      const adjustments = await sources.adjustmentsOf(month);
      const oneOffs = await sources.oneOffsOf(month);
      const income = monthIncome(all.sources, all.amounts, month, adjustments);
      return ok({
        month,
        sources: income.lines,
        oneOffs,
        ...monthTotals(income.lines, oneOffs),
      });
    },

    /** BR1.9 with BR2.6: per month in [from, to], the sources plus the one-off incomes. */
    async getMonthlyIncomeTotals(from, to) {
      if (!isMonthRef(from) || !isMonthRef(to)) return validation("month", "month.invalid");
      const distance = monthDistance(from, to);
      if (distance < 0) return validation("month", "range.inverted");
      if (distance >= MAX_INCOME_RANGE_MONTHS) return validation("month", "range.tooLong");
      const totals = await sources.monthTotals(from, to);
      const extra = await sources.oneOffTotals(from, to);
      const byMonth = new Map(totals.map((t) => [t.month, t.totalCents]));
      for (const e of extra) byMonth.set(e.month, (byMonth.get(e.month) ?? 0) + e.totalCents);
      return ok(
        monthRange(from, to).map((month) => ({
          month,
          totalIncomeCents: byMonth.get(month) ?? 0,
        })),
      );
    },

    saveMonthIncome,

    async adjustMonth(sourceId, month, amountCents) {
      return oneLine(await saveMonthIncome(month, [{ sourceId, amountCents }]));
    },

    async clearAdjustment(sourceId, month) {
      return oneLine(await saveMonthIncome(month, [{ sourceId, amountCents: null }]));
    },

    /** F3 of U2 (BR2.1–BR2.4): the one-off income, once per key. */
    async addOneOff(input) {
      const valid = validateOneOff(input, civilDateInSaoPaulo(now()));
      if (!valid.ok) return valid;
      return ok(await sources.insertOneOff(valid.value));
    },

    /** F4 of U2 (BR2.5): only her own; another person's is NOT_FOUND. */
    async removeOneOff(oneOffId) {
      if (!isUuid(oneOffId)) return oneOffNotFound();
      return (await sources.deleteOneOff(oneOffId)) ? ok(undefined) : oneOffNotFound();
    },
  };
}
