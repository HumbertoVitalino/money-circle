"use client";

// OwnershipChoice (intent 261206 U3; BR1.4, BR1.6, BR3.4, BR9.1; interaction-spec.md): "De quem
// é" an expense of a shared organizer, in the quick record (T4) and in the edit screen (T6). It
// replaces the "Dividida / Individual" of U6. The options come from ownershipOptions, already
// said from the point of view of who is writing. A radiogroup with the legend "De quem é", of
// native radio buttons (Tab enters, the arrows move, Space checks); with three or more members
// the other members are behind "Só de...", which opens a listbox. The sentence of the
// confirmation and the warning of reconfirmation are linked to the group by aria-describedby.
// Long names are shortened on screen and kept whole in the accessible name. States: default,
// only-other, member-pick, reconfirm, disabled; "hidden" is the caller not rendering it (Pessoal).
// Intent 261206, U7 (BR2.2): "locked", Só minha checked and disabled, described by the sentence of
// "Pago com".
import { type KeyboardEvent, useId, useRef } from "react";
import {
  confirmationSentence,
  optionKey,
  type OwnershipChoice as Choice,
  type OwnershipOption,
  reconfirmSentence,
} from "@/ledger/domain/ownership";

export interface OwnershipChoiceProps {
  /** From ownershipOptions, in order. */
  options: readonly OwnershipOption[];
  value: Choice;
  onChange: (choice: Choice) => void;
  disabled?: boolean;
  /** BR3.4: the name of the person who will have to confirm again, or null. */
  reconfirmName?: string | null;
  /** The chosen "Só de [nome]" is the stored one, already confirmed: no sentence (only-other). */
  confirmed?: boolean;
  testId?: string;
  /**
   * Intent 261206, U7 (BR2.2): the id of the "Pago com" sentence that locks the choice in Só
   * minha (state locked); the group is disabled and described by it.
   */
  lockedBy?: string | null;
}

/** The longest name shown whole; longer ones end in "…" (the accessible name keeps it whole). */
export const SHORT_NAME_LENGTH = 16;

export function shortLabel(label: string): string {
  return label.length > SHORT_NAME_LENGTH ? `${label.slice(0, SHORT_NAME_LENGTH - 1)}…` : label;
}

/** "Só de..." groups the other members only with two or more of them (BR1.6, BR9.1). */
export function pickedMembers(options: readonly OwnershipOption[]): OwnershipOption[] {
  const others = options.filter((o) => o.asksConfirmation);
  return others.length >= 2 ? others : [];
}

const PICK_KEY = "member-pick";

export function OwnershipChoice({
  options,
  value,
  onChange,
  disabled: disabledAsked = false,
  reconfirmName = null,
  confirmed = false,
  testId = "ownership",
  lockedBy = null,
}: OwnershipChoiceProps) {
  const disabled = disabledAsked || lockedBy !== null;
  const name = useId();
  const legendId = useId();
  const sentenceId = useId();
  const reconfirmId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const picked = pickedMembers(options);
  const direct = options.filter((o) => !picked.includes(o));
  const selectedKey = optionKey(value);
  const selected = options.find((o) => o.key === selectedKey) ?? null;
  const pickOpen = picked.some((o) => o.key === selectedKey);
  const sentence =
    !confirmed && selected?.asksConfirmation && selected.name
      ? confirmationSentence(selected.name)
      : null;
  const reconfirm = reconfirmName ? reconfirmSentence(reconfirmName) : null;
  const describedBy = [sentence ? sentenceId : null, reconfirm ? reconfirmId : null, lockedBy]
    .filter(Boolean)
    .join(" ");

  function moveInList(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || items.length === 0) return;
    event.preventDefault();
    items[(at + step + items.length) % items.length]?.focus();
  }

  const radio = (key: string, label: string, choose: () => void, checked: boolean) => (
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
        aria-label={label}
        data-testid={`${testId}-${key.replace(":", "-")}`}
        onChange={choose}
        className="size-5 accent-[var(--primary)]"
      />
      <span aria-hidden="true">{shortLabel(label)}</span>
    </label>
  );

  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={legendId}
      aria-describedby={describedBy || undefined}
      disabled={disabled}
      className="flex flex-col gap-1.5"
      data-testid={testId}
    >
      <legend id={legendId} className="text-[13px] leading-[18px] font-medium text-foreground">
        De quem é
      </legend>
      <div className="flex flex-wrap gap-2">
        {direct.map((option) =>
          radio(
            option.key,
            option.label,
            () => onChange(option.choice),
            option.key === selectedKey,
          ),
        )}
        {picked.length > 0
          ? radio(PICK_KEY, "Só de...", () => onChange(picked[0]!.choice), pickOpen)
          : null}
      </div>
      {pickOpen ? (
        <div
          ref={listRef}
          role="listbox"
          aria-label="Só de quem"
          tabIndex={-1}
          onKeyDown={moveInList}
          className="flex flex-col gap-1 rounded-md border p-1"
          data-testid={`${testId}-member-list`}
        >
          {picked.map((option) => {
            const isSelected = option.key === selectedKey;
            return (
              <div
                key={option.key}
                role="option"
                aria-selected={isSelected}
                aria-label={option.label}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => !disabled && onChange(option.choice)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (!disabled) onChange(option.choice);
                  }
                }}
                className="flex min-h-11 cursor-pointer items-center rounded px-3 text-[15px] aria-selected:font-medium aria-selected:underline"
                data-testid={`${testId}-option-${option.key.replace(":", "-")}`}
              >
                <span aria-hidden="true">{shortLabel(option.name ?? option.label)}</span>
              </div>
            );
          })}
        </div>
      ) : null}
      {sentence ? (
        <p
          id={sentenceId}
          className="text-[13px] leading-[18px] text-muted-foreground"
          data-testid={`${testId}-sentence`}
        >
          {sentence}
        </p>
      ) : null}
      {reconfirm ? (
        <p
          id={reconfirmId}
          className="text-[13px] leading-[18px] text-foreground"
          data-testid={`${testId}-reconfirm`}
        >
          {reconfirm}
        </p>
      ) : null}
    </fieldset>
  );
}

/** What the "ownership" section reads from the form's `ctx` (typed by its owner, U6's entry). */
export interface OwnershipFormContext {
  kind: "expense" | "income";
  ownershipOptions: readonly OwnershipOption[];
  ownership: Choice;
  setOwnership: (choice: Choice) => void;
  /** Intent 261206, U7 (BR2.2): the id of the "Pago com" sentence locking it, or null. */
  ownershipLockedBy?: string | null;
}

export function isOwnershipFormContext(value: unknown): value is OwnershipFormContext {
  return (
    typeof value === "object" &&
    value !== null &&
    "setOwnership" in value &&
    typeof (value as { setOwnership: unknown }).setOwnership === "function" &&
    "ownershipOptions" in value &&
    "ownership" in value
  );
}

/** The section of "Mais opções" (contract 8). */
export function OwnershipSection({ ctx }: { ctx: unknown }) {
  if (!isOwnershipFormContext(ctx) || ctx.kind !== "expense") return null;
  if (ctx.ownershipOptions.length === 0) return null;
  return (
    <OwnershipChoice
      options={ctx.ownershipOptions}
      value={ctx.ownership}
      onChange={ctx.setOwnership}
      lockedBy={ctx.ownershipLockedBy ?? null}
    />
  );
}
