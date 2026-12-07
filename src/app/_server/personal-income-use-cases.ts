// Composition of PersonalIncome for the screens (server only; intent 261206, U1): each call opens
// the person's transaction for her live device session (NFR14.15) and builds
// PersonalIncomePortV1 over that `tx`, so every read and write sees only her own sources
// (ADR-016, BR5.1). Perfil > Rendimentos uses these; the Divisão reads the income through the
// same port (income-split-deps.ts).
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import type {
  IncomeSourceV1,
  PersonalIncomePortV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { monthOf } from "@/shared-kernel/month-ref";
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
