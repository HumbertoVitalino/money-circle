// Composition of PersonalIncome for the screens (server only; intent 261206, U1): each call opens
// the person's transaction for her live device session (NFR14.15) and builds
// PersonalIncomePortV1 over that `tx`, so every read and write sees only her own sources
// (ADR-016, BR5.1). Perfil > Rendimentos uses these; the Divisão reads the income through the
// same port (income-split-deps.ts). U2 adds the entries of a month (R4, R5): the adjustments, the
// one-off incomes and the Divisões an adjustment changes, read in the same transaction.
import { affectedSplits } from "@/income-split/application/read-split";
import {
  createSplitRepository,
  type SplitTarget,
} from "@/income-split/infrastructure/split-repository";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import type {
  IncomeSourceV1,
  MonthIncomeChangeV1,
  MonthIncomeV1,
  NewOneOffIncomeV1,
  OneOffIncomeV1,
  PersonalIncomePortV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { civilDateInSaoPaulo, isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";

function portFor(tx: PersonTx, now: () => Date): PersonalIncomePortV1 {
  return createPersonalIncomePort({ sources: createIncomeSourceRepository(tx), now });
}

/** Runs `work` with the port of the person, in one transaction. */
function withIncome<T>(
  session: PersonSession,
  work: (port: PersonalIncomePortV1) => Promise<Result<T>>,
  now: () => Date = () => new Date(),
): Promise<Result<T>> {
  return withPersonTransaction(session, (tx) => work(portFor(tx, now)));
}

/** What Perfil > Rendimentos shows (R3): her sources and the income of the current month. */
export interface IncomeSourcesData {
  month: MonthRef;
  /** Open sources (still counting in the current month or later), by start month. */
  open: IncomeSourceV1[];
  /** Ended sources ("Encerradas"), the most recently ended first. */
  ended: IncomeSourceV1[];
  /** BR1.9: the sum of the amounts in force in the current month, in integer cents. */
  monthTotalCents: number;
}

/** F5 and the list of R3. */
export function loadIncomeSources(
  session: PersonSession,
  now: Date = new Date(),
): Promise<Result<IncomeSourcesData>> {
  const month = monthOf(now);
  return withIncome(
    session,
    async (port) => {
      const sources = await port.listMySources();
      if (!sources.ok) return sources;
      const income = await port.getMonthIncome(month);
      if (!income.ok) return income;
      const isOpen = (s: IncomeSourceV1) => s.endMonth === null || s.endMonth >= month;
      return ok({
        month,
        open: sources.value
          .filter(isOpen)
          .sort((a, b) => a.startMonth.localeCompare(b.startMonth) || a.name.localeCompare(b.name)),
        ended: sources.value
          .filter((s) => !isOpen(s))
          .sort((a, b) => (b.endMonth ?? "").localeCompare(a.endMonth ?? "")),
        monthTotalCents: income.value.splitIncomeCents,
      });
    },
    () => now,
  );
}

/** The first month the section "Entradas do mês" reaches (BR5.1 of U2). */
const FIRST_ENTRIES_MONTH = "2000-01";

/**
 * The month of the section "Entradas do mês" from `?mes=AAAA-MM` (BR5.1 of U2): a well-formed
 * month from 2000-01 to the current one; anything else, the future included, is the current month.
 */
export function entriesMonthOf(raw: unknown, now: Date = new Date()): MonthRef {
  const current = monthOf(now);
  if (!isMonthRef(raw) || raw < FIRST_ENTRIES_MONTH || raw > current) return current;
  return raw;
}

/** What R4 shows for a month (U2 F1): the income of the month and the Divisões it changes. */
export interface MonthEntriesData {
  month: MonthRef;
  currentMonth: MonthRef;
  /** Today in São Paulo ("YYYY-MM-DD"): the last date of a one-off income (BR2.1). */
  today: string;
  income: MonthIncomeV1;
  /** BR3.5, BR5.3: the shared organizers of the month, frozen or not; never an income. */
  splits: SplitTarget[];
}

/**
 * U2 F1: one person transaction reads the income of the month (getMonthIncome) and the Divisões
 * an adjustment changes (affectedSplits over app.my_month_split_targets, NFR1.10).
 */
export function loadMonthEntries(
  session: PersonSession,
  month: MonthRef,
  now: Date = new Date(),
): Promise<Result<MonthEntriesData>> {
  const clock = () => now;
  return withPersonTransaction(session, async (tx) => {
    const income = await portFor(tx, clock).getMonthIncome(month);
    if (!income.ok) return income;
    const splits = await affectedSplits(month, { split: createSplitRepository(tx), now: clock });
    if (!splits.ok) return splits;
    return ok({
      month,
      currentMonth: monthOf(now),
      today: civilDateInSaoPaulo(now),
      income: income.value,
      splits: splits.value,
    });
  });
}

/** U2 F2 and F3: [Salvar] of R4, every changed line at once (BR1.8). */
export function saveMonthIncomeFor(
  session: PersonSession,
  input: { month: MonthRef; lines: MonthIncomeChangeV1[] },
): Promise<Result<void>> {
  return withIncome(session, (port) => port.saveMonthIncome(input.month, input.lines));
}

/** U2 F3: "Voltar ao padrão" on its own (BR1.4). */
export function clearAdjustmentFor(
  session: PersonSession,
  input: { sourceId: string; month: MonthRef },
): Promise<Result<void>> {
  return withIncome(session, (port) => port.clearAdjustment(input.sourceId, input.month));
}

/** U2 F4: [Salvar] of R5 (BR2.1–BR2.4). */
export function addOneOffFor(
  session: PersonSession,
  input: NewOneOffIncomeV1,
): Promise<Result<OneOffIncomeV1>> {
  return withIncome(session, (port) => port.addOneOff(input));
}

/** U2 F5: [Excluir] of a one-off income, after the confirmation (BR2.5). */
export function removeOneOffFor(
  session: PersonSession,
  input: { oneOffId: string },
): Promise<Result<void>> {
  return withIncome(session, (port) => port.removeOneOff(input.oneOffId));
}

/** F1: "+ Adicionar fonte". */
export function createSourceFor(
  session: PersonSession,
  input: { name: string; defaultCents: number; startMonth: MonthRef },
): Promise<Result<IncomeSourceV1>> {
  return withIncome(session, (port) => port.createSource(input));
}

/** F2: "Mudar valor a partir deste mês". */
export function changeSourceFor(
  session: PersonSession,
  input: { sourceId: string; defaultCents: number },
): Promise<Result<IncomeSourceV1>> {
  return withIncome(session, (port) =>
    port.changeSourceDefault(input.sourceId, input.defaultCents),
  );
}

/** F3: "Encerrar a partir de um mês". */
export function endSourceFor(
  session: PersonSession,
  input: { sourceId: string; fromMonth: MonthRef },
): Promise<Result<void>> {
  return withIncome(session, (port) => port.endSource(input.sourceId, input.fromMonth));
}

/** F4: "Excluir fonte", after the warning. */
export function deleteSourceFor(
  session: PersonSession,
  input: { sourceId: string },
): Promise<Result<void>> {
  return withIncome(session, (port) => port.deleteSource(input.sourceId));
}
