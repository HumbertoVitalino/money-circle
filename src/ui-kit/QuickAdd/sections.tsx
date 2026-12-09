"use client";

// The sections U4 adds to "Mais opções" (T4) and to the edit screen (T6) through contract 8:
// the description with its announced counter (BR14.3), "Repetir todo mês" (BR15.1) and
// "Parcelar no cartão" with the card, the count and the preview read as a live region (BR17.1,
// BR17.4, BR17.5, NFR8.4). Intent 261209 (FR4.1, FR4.2, NFR2): in "Parcelar no cartão", the
// choice "Valor total | Valor da parcela" (AmountModeChoice, also used by the edit screen) and, in
// "Valor da parcela", the total computed before saving.
import { useId } from "react";
import { type AmountMode, isRecordFormContext } from "./form-context";

const AMOUNT_MODES: readonly (readonly [AmountMode, string])[] = [
  ["total", "Valor total"],
  ["installment", "Valor da parcela"],
];

/** FR4.1: "Valor total | Valor da parcela", native radios in a fieldset (keyboard and label). */
export function AmountModeChoice({
  value,
  onChange,
  testId = "installment-amount-mode",
  disabled = false,
}: {
  value: AmountMode;
  onChange: (mode: AmountMode) => void;
  testId?: string;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset data-testid={testId} disabled={disabled} className="flex flex-col gap-1">
      <legend className="pb-1 text-[13px] font-medium text-foreground">O valor digitado é</legend>
      <div className="flex flex-wrap gap-x-6">
        {AMOUNT_MODES.map(([mode, label]) => (
          <label
            key={mode}
            className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-foreground"
          >
            <input
              type="radio"
              name={name}
              value={mode}
              checked={value === mode}
              data-testid={`${testId}-${mode}`}
              onChange={() => onChange(mode)}
              className="size-5 accent-[var(--primary)]"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const MAX_DESCRIPTION = 140;

/** The description field, also used by the edit screen. */
export function DescriptionField({
  value,
  onChange,
  testId = "record-description",
}: {
  value: string;
  onChange: (value: string) => void;
  testId?: string;
}) {
  const id = useId();
  const length = [...value].length;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] leading-[18px] font-medium text-foreground">
        Descrição
      </label>
      <input
        id={id}
        value={value}
        maxLength={MAX_DESCRIPTION}
        autoComplete="off"
        aria-describedby={`${id}-count`}
        data-testid={testId}
        onChange={(event) => onChange(event.target.value.replace(/[\r\n]+/g, " "))}
        className="h-11 rounded-md border border-input bg-card px-3 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <p
        id={`${id}-count`}
        aria-live="polite"
        data-testid={`${testId}-count`}
        className="text-right text-xs text-muted-foreground"
      >
        {length} de {MAX_DESCRIPTION} caracteres
      </p>
    </div>
  );
}

export function DescriptionSection({ ctx }: { ctx: unknown }) {
  if (!isRecordFormContext(ctx)) return null;
  return <DescriptionField value={ctx.description} onChange={ctx.setDescription} />;
}

const CHECK =
  "flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-foreground [&_input]:size-5 [&_input]:accent-[var(--primary)]";

export function RecurringSection({ ctx }: { ctx: unknown }) {
  if (!isRecordFormContext(ctx)) return null;
  return (
    <label className={CHECK}>
      <input
        type="checkbox"
        checked={ctx.recurring}
        data-testid="record-recurring"
        onChange={(event) => ctx.setRecurring(event.target.checked)}
      />
      Repetir todo mês
    </label>
  );
}

const COUNTS = Array.from({ length: 23 }, (_, i) => i + 2);
const SELECT =
  "h-11 rounded-md border border-input bg-card px-3 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function InstallmentsSection({ ctx }: { ctx: unknown }) {
  const cardId = useId();
  const countId = useId();
  if (!isRecordFormContext(ctx) || ctx.kind !== "expense") return null;
  // Intent 261206, U5 (F7, R-03): the card of any purchase, starting at "Sem cartão"; never on a
  // recurring expense (BR3.1).
  const cardChoice =
    ctx.cards.length > 0 && !ctx.recurring ? (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={cardId} className="text-[13px] font-medium">
          Cartão
        </label>
        <select
          id={cardId}
          value={ctx.cardId ?? ""}
          data-testid="record-card"
          onChange={(event) => ctx.setCardId(event.target.value === "" ? null : event.target.value)}
          className={SELECT}
        >
          <option value="">Sem cartão</option>
          {ctx.cards.map((card) => (
            <option key={card.cardId} value={card.cardId}>
              {card.name}
            </option>
          ))}
        </select>
        <p
          aria-live="polite"
          data-testid="record-invoice-preview"
          className="text-[13px] text-muted-foreground"
        >
          {ctx.installments ? "" : (ctx.invoicePreview ?? "")}
        </p>
      </div>
    ) : null;
  return (
    <div className="flex flex-col gap-3">
      {cardChoice}
      <label className={CHECK}>
        <input
          type="checkbox"
          checked={ctx.installments}
          data-testid="record-installments"
          onChange={(event) => ctx.setInstallments(event.target.checked)}
        />
        Parcelar no cartão
      </label>
      {ctx.installments && ctx.cards.length > 0 ? (
        <div className="flex flex-col gap-3 pl-8">
          <div className="flex gap-3">
            <div className="flex w-28 flex-col gap-1.5">
              <label htmlFor={countId} className="text-[13px] font-medium">
                Parcelas
              </label>
              <select
                id={countId}
                value={ctx.installmentCount}
                data-testid="installment-count"
                onChange={(event) => ctx.setInstallmentCount(Number(event.target.value))}
                className={SELECT}
              >
                {COUNTS.map((count) => (
                  <option key={count} value={count}>
                    {count}x
                  </option>
                ))}
              </select>
            </div>
          </div>
          <AmountModeChoice value={ctx.amountMode} onChange={ctx.setAmountMode} />
          {ctx.amountMode === "installment" ? (
            <p
              aria-live="polite"
              data-testid="installment-total"
              className="text-[15px] font-semibold text-foreground tabular-nums"
            >
              {ctx.totalText ?? ""}
            </p>
          ) : null}
          <button
            type="button"
            data-testid="installment-add-card"
            onClick={ctx.addCard}
            className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            Cadastrar outro cartão
          </button>
        </div>
      ) : null}
      <p
        aria-live="polite"
        data-testid="installment-preview"
        className="pl-8 text-[13px] text-muted-foreground"
      >
        {ctx.installments ? (ctx.preview ?? "") : ""}
      </p>
    </div>
  );
}
