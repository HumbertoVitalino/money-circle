"use client";

// Intent 261211, Step 18 (FR2.1, NFR1, NFR2): the split simulator of the opening. Show the math
// instead of promising it: two incomes and a bill, typed in reais, and the part of each person by
// income next to the half-and-half part, struck through. The math is the app's own rule
// (split-simulation.ts → splitProportionally), in integer cents; nothing is stored or sent. Every
// field has its label, and the result is announced politely as it changes.
// Intent 261214, U2 (FR5.2): a card on the sand band of the fair split, under the band's title (so
// its own title is an h3), with the label "Exemplo". Same math, fields, messages and aria-live.
import { useId, useState } from "react";
import { formatProportion } from "@/income-split/domain/month-split";
import {
  formatAmountInput,
  normalizeAmountInput,
  parseAmountInput,
} from "@/shared-kernel/amount-input";
import { formatBRL } from "@/shared-kernel/format-brl";
import { LANDING_SIMULATOR, LANDING_SPLIT_BAND, type SimulatorFieldId } from "./landing-content";
import { basisPointsWidth, type SimulatedShare, simulateSplit } from "./split-simulation";

type Texts = Record<SimulatorFieldId, string>;

const INITIAL_TEXTS = Object.fromEntries(
  LANDING_SIMULATOR.fields.map((field) => [field.id, formatAmountInput(field.initialCents)]),
) as Texts;

function MoneyInput({
  id,
  fieldId,
  label,
  value,
  onChange,
}: {
  id: string;
  fieldId: SimulatorFieldId;
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-muted-foreground">
        {label}
      </label>
      <div className="flex items-baseline gap-2 border-b border-input pb-1 transition-[box-shadow] focus-within:border-foreground focus-within:shadow-[0_1px_0_0_var(--foreground)]">
        <span aria-hidden="true" className="text-lg font-medium text-muted-foreground">
          R$
        </span>
        <input
          id={id}
          data-testid={`simulator-input-${fieldId}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={value}
          onChange={(event) => onChange(normalizeAmountInput(event.target.value))}
          className="w-full min-w-0 bg-transparent py-1 text-2xl leading-8 font-semibold tracking-tight tabular-nums text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
      </div>
    </div>
  );
}

function ShareRow({
  who,
  label,
  share,
  swatch,
}: {
  who: "higher" | "lower";
  label: string;
  share: SimulatedShare;
  swatch: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2 leading-6 font-medium">
          <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${swatch}`} />
          {label}
        </span>
        <span className="text-sm text-muted-foreground" data-testid={`simulator-proportion-${who}`}>
          {formatProportion(share.proportionBasisPoints)} {LANDING_SIMULATOR.ofTheBill}
        </span>
      </dt>
      <dd className="flex shrink-0 flex-col items-end text-right">
        <span
          className="text-2xl leading-8 font-semibold tracking-tight tabular-nums sm:text-3xl sm:leading-9"
          data-testid={`simulator-share-${who}`}
        >
          {formatBRL(share.shareCents)}
        </span>
        <span className="text-sm text-muted-foreground">
          <span className="sr-only">{LANDING_SIMULATOR.halfScreenReader} </span>
          <s className="tabular-nums" data-testid={`simulator-half-${who}`}>
            {formatBRL(share.halfCents)}
          </s>
        </span>
      </dd>
    </div>
  );
}

export function SplitSimulator() {
  const baseId = useId();
  const [texts, setTexts] = useState<Texts>(INITIAL_TEXTS);
  const result = simulateSplit({
    higherCents: parseAmountInput(texts.higher),
    lowerCents: parseAmountInput(texts.lower),
    billCents: parseAmountInput(texts.bill),
  });
  const titleId = `${baseId}-title`;

  let message: string | null = null;
  if (result.kind === "missing-bill") message = LANDING_SIMULATOR.missingBill;
  if (result.kind === "missing-income") message = LANDING_SIMULATOR.missingIncome;
  if (result.kind === "too-large") message = LANDING_SIMULATOR.tooLarge;

  let comparison: string | null = null;
  if (result.kind === "ok") {
    const saved = result.lower.halfCents - result.lower.shareCents;
    if (saved > 0) comparison = LANDING_SIMULATOR.difference(formatBRL(saved));
    else if (result.higher.proportionBasisPoints === result.lower.proportionBasisPoints) {
      comparison = LANDING_SIMULATOR.equal;
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      data-testid="landing-simulator"
      className="flex min-w-0 flex-col gap-6 rounded-card border border-border bg-card p-6 text-card-foreground sm:p-8"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h3 id={titleId} className="type-section md:text-2xl md:leading-8">
            {LANDING_SIMULATOR.title}
          </h3>
          <p className="text-sm leading-5 text-muted-foreground">{LANDING_SIMULATOR.intro}</p>
        </div>
        <span
          data-testid="simulator-example-label"
          className="shrink-0 rounded-full bg-muted px-3 py-1 type-label text-foreground"
        >
          {LANDING_SPLIT_BAND.exampleLabel}
        </span>
      </div>

      <div className="flex flex-col gap-5">
        {LANDING_SIMULATOR.fields.map((field) => (
          <MoneyInput
            key={field.id}
            id={`${baseId}-${field.id}`}
            fieldId={field.id}
            label={field.label}
            value={texts[field.id]}
            onChange={(text) => setTexts((current) => ({ ...current, [field.id]: text }))}
          />
        ))}
      </div>

      <div
        className="flex flex-col gap-4 border-t border-border pt-5"
        aria-live="polite"
        data-testid="simulator-result"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm leading-5 font-medium text-muted-foreground">
            {LANDING_SIMULATOR.resultTitle}
          </p>
          {result.kind === "ok" ? (
            <p aria-hidden="true" className="text-xs leading-4 text-muted-foreground">
              <s>{LANDING_SIMULATOR.legend.struck}</s>
              {LANDING_SIMULATOR.legend.rest}
            </p>
          ) : null}
        </div>
        {result.kind === "ok" ? (
          <>
            <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-full bg-muted">
              <span
                className="h-full bg-foreground"
                style={{ width: basisPointsWidth(result.higher.proportionBasisPoints) }}
              />
              <span
                className="h-full bg-accent"
                style={{ width: basisPointsWidth(result.lower.proportionBasisPoints) }}
              />
            </div>
            <dl className="flex flex-col gap-4">
              <ShareRow
                who="higher"
                label={LANDING_SIMULATOR.rows.higher}
                share={result.higher}
                swatch="bg-foreground"
              />
              <ShareRow
                who="lower"
                label={LANDING_SIMULATOR.rows.lower}
                share={result.lower}
                swatch="bg-accent"
              />
            </dl>
            {comparison ? (
              <p className="text-sm leading-5 text-foreground" data-testid="simulator-comparison">
                {comparison}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-base leading-6 text-foreground" data-testid="simulator-message">
            {message}
          </p>
        )}
      </div>

      <p className="text-xs leading-4 text-muted-foreground" data-testid="simulator-notice">
        {LANDING_SIMULATOR.notice}
      </p>
    </section>
  );
}
