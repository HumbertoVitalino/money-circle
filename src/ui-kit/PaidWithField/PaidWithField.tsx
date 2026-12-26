"use client";

// PaidWithField (intent 261206, U7: F4, F5; BR2.1, BR2.2, BR2.4; interaction-spec "PaidWithField"):
// "Pago com" an expense, in the quick record (R9), in the edit screen (T6) and in the form of a
// series. A radiogroup with the legend "Pago com", of native radio buttons (Tab enters, the arrows
// move, Space checks): "Conta ou cartão" and each active benefit of the person, named with its
// balance ("VR, saldo R$ 320,00"). States: default ("Conta ou cartão"), benefit, hidden (the caller
// does not render it without an active benefit or in an installment purchase) and preset. With a
// benefit in a shared organizer, the caller locks "De quem é" in Só minha and this field says why
// in a live region, linked to the group by aria-describedby; the focus stays in the field.
import { useId } from "react";
import { signedAmount } from "@/ui-kit/PersonBalanceCard/balance-lines";

/** A benefit the expense can be paid with: hers and active (BR2.1). */
export interface PaidWithOption {
  benefitId: string;
  kind: "vr" | "va";
  name: string;
  /** BR1.2; absent for the archived benefit of an old expense, which shows no balance. */
  balanceCents?: number | null;
}

/** The sentence of the lock of "De quem é" (BR2.2, F4.2). */
export const PAID_WITH_LOCK = "Gasto pago com VR/VA é só seu e fica fora da Divisão.";

export const ACCOUNT_LABEL = "Conta ou cartão";

export interface PaidWithFieldProps {
  /** Her active benefits; the field is not rendered without one (state hidden). */
  options: readonly PaidWithOption[];
  /** Null is "Conta ou cartão". */
  value: string | null;
  onChange: (benefitId: string | null) => void;
  /** True in a shared organizer: choosing a benefit locks "De quem é" (BR2.2). */
  locksOwnership?: boolean;
  disabled?: boolean;
  testId?: string;
  /** The id of the sentence, for the "De quem é" group it locks (aria-describedby). */
  lockId?: string;
}

/** "VR, saldo R$ 320,00"; the negative balance keeps its sign (BR1.4). */
export function optionLabel(option: PaidWithOption): string {
  if (option.balanceCents === undefined || option.balanceCents === null) return option.name;
  return `${option.name}, saldo ${signedAmount(option.balanceCents)}`;
}

export function PaidWithField({
  options,
  value,
  onChange,
  locksOwnership = false,
  disabled = false,
  testId = "paid-with",
  lockId,
}: PaidWithFieldProps) {
  const name = useId();
  const legendId = useId();
  const ownSentenceId = useId();
  const sentenceId = lockId ?? ownSentenceId;
  const locked = locksOwnership && value !== null;

  const radio = (key: string, label: string, checked: boolean, choose: () => void) => (
    <label
      key={key}
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-[15px] text-foreground has-[:checked]:border-primary has-[:checked]:font-medium"
    >
      <input
        type="radio"
        name={name}
        value={key}
        checked={checked}
        disabled={disabled}
        data-testid={`${testId}-${key}`}
        onChange={choose}
        className="size-5 accent-[var(--primary)]"
      />
      {label}
    </label>
  );

  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={legendId}
      aria-describedby={locked ? sentenceId : undefined}
      disabled={disabled}
      className="flex flex-col gap-1.5"
      data-testid={testId}
    >
      <legend id={legendId} className="text-[13px] leading-[18px] font-medium text-foreground">
        Pago com
      </legend>
      <div className="flex flex-wrap gap-2">
        {radio("account", ACCOUNT_LABEL, value === null, () => onChange(null))}
        {options.map((option) =>
          radio(option.kind, optionLabel(option), value === option.benefitId, () =>
            onChange(option.benefitId),
          ),
        )}
      </div>
      {/* Always in the DOM, so the lock is announced when it comes (aria-live). */}
      <p
        id={sentenceId}
        aria-live="polite"
        data-testid={`${testId}-lock`}
        className="text-[13px] text-muted-foreground"
      >
        {locked ? PAID_WITH_LOCK : ""}
      </p>
    </fieldset>
  );
}
