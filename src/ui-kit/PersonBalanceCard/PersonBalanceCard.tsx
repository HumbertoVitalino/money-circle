// PersonBalanceCard (intent 261206, U4; interaction-spec "PersonBalanceCard", R1, F4.3): the
// person's balance of the month. Intent 261214 (FR6.1, decision 1): the highlight card of the
// panel, with the "Saldo final" large on top and then what makes it up: saldo anterior, + entradas,
// − minha parte nas saídas, − aplicações (the line of resgates only with a resgate, BR4.1). States:
// default, loading
// (a skeleton with the final height), empty ([Começar], BR2.4), without starting wealth
// ([Informar], BR2.4, BR4.6), before-start ("Seu saldo começa em …", never R$ 0,00, BR1.3), partial
// (the title "Saldo do mês (parcial)" and the reason lines, BR4.3), negative (the minus sign, the
// word "negativo" and the highlight token, BR4.4) and error ([Tentar de novo], NFR3.32). It is a
// region named by its h2; each line is text with the sign said in words, never only a color. Only
// [Entradas do mês] (the slot) and the links of the empty states take the focus.
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatBRL } from "@/shared-kernel/format-brl";
import { BlockError } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { buttonVariants } from "@/ui-kit/Button/Button";
import {
  type PartialLine,
  partialLines,
  signedAmount,
  spokenSignedAmount,
  startsInText,
} from "./balance-lines";

export interface PersonBalanceFigures {
  openingCents: number;
  incomeCents: number;
  myExpensesCents: number;
  investedCents: number;
  redeemedCents: number;
  closingCents: number;
  partial: PartialLine[];
}

export type PersonBalanceData =
  | { state: "loading" }
  | { state: "error"; detail?: string }
  /** BR2.4: no source and no starting wealth. */
  | { state: "start" }
  /** BR2.4, BR4.6: a source, no starting wealth. */
  | { state: "wealth" }
  /** BR1.3. */
  | { state: "before-start"; startMonth: string }
  | {
      state: "balance";
      balance: PersonBalanceFigures;
      /** The names of the organizers she still reads, for the "parcial" lines. */
      organizerNames: Readonly<Record<string, string>>;
      /** Intent 261206, U6 (BR2.3, F8): only in the current month; the balance plus the boxes. */
      totalWealthCents?: number;
    };

export interface PersonBalanceCardProps {
  data: PersonBalanceData;
  /** BR5.7: [Entradas do mês], which opens R4 in the panel's month. */
  incomeAction?: ReactNode;
  /** Where [Começar] goes (the welcome, BR2.4). */
  startHref?: string;
  /** Where [Informar] goes (R3, BR2.4). */
  wealthHref?: string;
}

export const BALANCE_LOAD_FAILED = "Não foi possível carregar o saldo.";
export const EMPTY_TEXT = "Informe seus rendimentos e seu patrimônio para ver o saldo do mês";
export const WEALTH_TEXT = "Informe seu patrimônio para ver o saldo do mês";
/** Intent 261206, U6 (BR2.3, F8). */
export const TOTAL_WEALTH_TEXT = "Patrimônio total (saldo + caixinhas)";

const CARD = "mt-4 rounded-card bg-card-hero p-4";

const ROW = "flex items-baseline justify-between gap-4 py-1 text-sm";

/** A part of the sum: what comes in is sage with "+", what goes out is ink with "−". */
function Line({
  label,
  sign,
  cents,
  testId,
}: {
  label: string;
  sign: "+" | "−";
  cents: number;
  testId: string;
}) {
  return (
    <div className={ROW} data-testid={testId}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-semibold whitespace-nowrap tabular-nums",
          sign === "+" ? "text-income" : "text-expense",
        )}
      >
        <span aria-hidden="true">
          {sign} {formatBRL(cents)}
        </span>
        <span className="sr-only">
          {sign === "+" ? "mais " : "menos "}
          {formatBRL(cents)}
        </span>
      </dd>
    </div>
  );
}

/** A balance, which may be negative (BR4.4). */
function SignedLine({ label, cents, testId }: { label: string; cents: number; testId: string }) {
  return (
    <div className={ROW} data-testid={testId}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "font-semibold whitespace-nowrap tabular-nums",
          cents < 0 && "text-destructive",
        )}
      >
        <SignedAmount cents={cents} />
      </dd>
    </div>
  );
}

function SignedAmount({ cents }: { cents: number }) {
  return (
    <>
      <span aria-hidden="true">{signedAmount(cents)}</span>
      <span className="sr-only">{spokenSignedAmount(cents)}</span>
    </>
  );
}

function Title({ partial = false }: { partial?: boolean }) {
  return (
    <h2 id="person-balance-title" className="type-section" data-testid="balance-title">
      {partial ? "Saldo do mês (parcial)" : "Saldo do mês"}
    </h2>
  );
}

export function PersonBalanceCard({
  data,
  incomeAction,
  startHref = "/boas-vindas",
  wealthHref = "/perfil/rendimentos#patrimonio",
}: PersonBalanceCardProps) {
  if (data.state === "error") {
    return (
      <BlockError message={BALANCE_LOAD_FAILED} detail={data.detail} testId="block-error-balance" />
    );
  }
  if (data.state === "loading") {
    return (
      <section
        aria-labelledby="person-balance-title"
        aria-busy="true"
        data-testid="person-balance-loading"
        className={cn(CARD, "min-h-[236px]")}
      >
        <Title />
        <span className="sr-only" role="status">
          Carregando…
        </span>
        <div aria-hidden="true" className="mt-3 flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, index) => (
            <span
              key={index}
              className="block h-4 w-full animate-pulse rounded bg-card motion-reduce:animate-none"
            />
          ))}
        </div>
      </section>
    );
  }

  const partial = data.state === "balance" && data.balance.partial.length > 0;
  return (
    <section
      aria-labelledby="person-balance-title"
      data-testid="person-balance"
      data-state={data.state}
      className={CARD}
    >
      <Title partial={partial} />
      {data.state === "start" || data.state === "wealth" ? (
        <div className="flex flex-col items-start gap-3 pt-2">
          <p className="text-[15px] leading-[22px]" data-testid="balance-empty-text">
            {data.state === "start" ? EMPTY_TEXT : WEALTH_TEXT}
          </p>
          <Link
            href={data.state === "start" ? startHref : wealthHref}
            data-testid={data.state === "start" ? "balance-start" : "balance-inform"}
            className={buttonVariants({ variant: "primary" })}
          >
            {data.state === "start" ? "Começar" : "Informar"}
          </Link>
        </div>
      ) : null}
      {data.state === "before-start" ? (
        <p className="pt-2 text-[15px] leading-[22px]" data-testid="balance-before-start">
          {startsInText(data.startMonth)}
        </p>
      ) : null}
      {data.state === "balance" ? (
        <BalanceLines
          balance={data.balance}
          organizerNames={data.organizerNames}
          totalWealthCents={data.totalWealthCents}
          incomeAction={incomeAction}
        />
      ) : null}
    </section>
  );
}

function BalanceLines({
  balance,
  organizerNames,
  totalWealthCents,
  incomeAction,
}: {
  balance: PersonBalanceFigures;
  organizerNames: Readonly<Record<string, string>>;
  totalWealthCents?: number;
  incomeAction?: ReactNode;
}) {
  const reasons = partialLines(balance.partial, organizerNames);
  return (
    <>
      {reasons.shown.length > 0 ? (
        <ul className="flex flex-col gap-1 pt-2 text-sm" data-testid="balance-partial">
          {reasons.shown.map((text) => (
            <li key={text}>{text}</li>
          ))}
          {reasons.more > 0 ? <li>e mais {reasons.more}</li> : null}
        </ul>
      ) : null}
      {/* Every line is a direct child of the dl (a dt/dd group), so the list stays valid. */}
      <dl className="mt-3">
        <div
          className="mb-2 flex flex-col gap-1 border-b border-border pb-3"
          data-testid="balance-closing"
        >
          <dt className="text-sm text-muted-foreground">Saldo final</dt>
          <dd
            className={cn(
              "type-amount-hero break-words",
              balance.closingCents < 0 && "text-destructive",
            )}
          >
            <SignedAmount cents={balance.closingCents} />
          </dd>
        </div>
        <SignedLine label="Saldo anterior" cents={balance.openingCents} testId="balance-opening" />
        <Line label="Entradas" sign="+" cents={balance.incomeCents} testId="balance-income" />
        <Line
          label="Minha parte nas saídas"
          sign="−"
          cents={balance.myExpensesCents}
          testId="balance-my-expenses"
        />
        <Line label="Aplicações" sign="−" cents={balance.investedCents} testId="balance-invested" />
        {balance.redeemedCents > 0 ? (
          <Line label="Resgates" sign="+" cents={balance.redeemedCents} testId="balance-redeemed" />
        ) : null}
        {totalWealthCents !== undefined ? (
          <SignedLine
            label={TOTAL_WEALTH_TEXT}
            cents={totalWealthCents}
            testId="balance-total-wealth"
          />
        ) : null}
      </dl>
      {incomeAction ? <div className="pt-3">{incomeAction}</div> : null}
    </>
  );
}
