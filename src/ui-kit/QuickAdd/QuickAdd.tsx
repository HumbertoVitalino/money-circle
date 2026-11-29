"use client";

// QuickAdd, the minimal path of the quick record (T4, F4, BR4.2–BR4.7, NFR2.1): the amount in
// focus, "Saída", the first 5 expense categories plus "Mais", and "Registrar". Three actions:
// type the amount, tap a category, tap "Registrar". The idempotency key is generated when the
// window opens and kept until success, so a retry never duplicates (BR4.6, NFR9.1).
import { Dialog } from "radix-ui";
import { useCallback, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";

export const QUICK_RECORD_VISIBLE = 5;

export interface QuickAddCategory {
  categoryId: string;
  name: string;
}

export interface QuickAddInput {
  organizerId: string;
  amountCents: number;
  categoryId: string;
  idempotencyKey: string;
}

export type QuickAddResult<T> =
  { ok: true; value: T } | { ok: false; message: string; reason?: string; correlationId?: string };

export interface QuickAddProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizerId: string;
  organizerName: string;
  categories: QuickAddCategory[];
  record: (input: QuickAddInput) => Promise<QuickAddResult<T>>;
  onRecorded: (value: T) => void;
  newKey?: () => string;
  /** Where the focus goes back when the window closes: the (+) button (interaction-spec). */
  returnFocusTo?: RefObject<HTMLElement | null>;
}

const MAX_CENTS = 999_999_999;

export function QuickAdd<T>(props: QuickAddProps<T>) {
  const { open, onOpenChange, returnFocusTo } = props;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          data-testid="quick-add"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (returnFocusTo?.current) {
              event.preventDefault();
              returnFocusTo.current.focus();
            }
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          {open ? <QuickAddForm {...props} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function QuickAddForm<T>({
  organizerId,
  organizerName,
  categories,
  record,
  onRecorded,
  onOpenChange,
  newKey = () => crypto.randomUUID(),
}: QuickAddProps<T>) {
  const [amountText, setAmountText] = useState("");
  const [amountCents, setAmountCents] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per opening of the quick record (Q3); kept on failures.
  const [idempotencyKey] = useState(newKey);
  const chipsRef = useRef<HTMLDivElement>(null);
  // The order is the one of the opening and does not change while it stays open (F6).
  const [ordered] = useState(categories);

  const visible = showAll ? ordered : ordered.slice(0, QUICK_RECORD_VISIBLE);
  const hidden = ordered.length - QUICK_RECORD_VISIBLE;
  const tooLarge = amountCents > MAX_CENTS;
  const canRecord = amountCents > 0 && !tooLarge && categoryId !== null && !saving;
  const hint =
    amountCents === 0 ? "Digite um valor" : tooLarge ? "O valor máximo é R$ 9.999.999,99" : null;

  const focusChip = useCallback((index: number) => {
    const chips = chipsRef.current?.querySelectorAll<HTMLButtonElement>("button[data-chip]");
    if (!chips || chips.length === 0) return;
    chips[(index + chips.length) % chips.length]?.focus();
  }, []);

  function handleChipKeys(event: KeyboardEvent<HTMLDivElement>) {
    const chips = [
      ...(chipsRef.current?.querySelectorAll<HTMLButtonElement>("button[data-chip]") ?? []),
    ];
    const current = chips.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      focusChip(current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      focusChip(current - 1);
    }
  }

  async function submit() {
    if (!canRecord || categoryId === null) return;
    setSaving(true);
    setError(null);
    try {
      const result = await record({ organizerId, amountCents, categoryId, idempotencyKey });
      if (result.ok) {
        onRecorded(result.value);
        onOpenChange(false);
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      // Network failure: the fields and the key stay, so "Registrar" again does not duplicate.
      setError("Algo deu errado. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-6"
    >
      <Dialog.Title className="text-lg leading-[26px] font-semibold">Novo lançamento</Dialog.Title>

      <AmountField
        value={amountText}
        onValueChange={(text, cents) => {
          setAmountText(text);
          setAmountCents(cents);
        }}
        onEnter={() => focusChip(0)}
        describedBy={hint ? "amount-hint" : undefined}
        invalid={tooLarge}
      />

      <div className="flex gap-2" role="group" aria-label="Tipo">
        <span
          data-testid="kind-expense"
          aria-current="true"
          className="rounded-sm bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground"
        >
          Saída
        </span>
      </div>

      <div
        ref={chipsRef}
        role="group"
        aria-label="Categoria"
        onKeyDown={handleChipKeys}
        className="flex flex-wrap gap-2"
      >
        {visible.map((category) => {
          const selected = category.categoryId === categoryId;
          return (
            <button
              key={category.categoryId}
              type="button"
              data-chip
              data-testid={`category-chip-${category.name}`}
              aria-pressed={selected}
              onClick={() => setCategoryId(category.categoryId)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-[13px] font-medium",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-transparent text-foreground hover:bg-accent",
              )}
            >
              <CategoryIcon name={category.name} className="size-4" />
              {category.name}
            </button>
          );
        })}
        {!showAll && hidden > 0 ? (
          <button
            type="button"
            data-chip
            data-testid="category-more"
            aria-expanded={false}
            onClick={() => setShowAll(true)}
            className="inline-flex h-9 items-center rounded-sm border border-input px-3 text-[13px] font-medium text-foreground hover:bg-accent"
          >
            Mais
          </button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground" data-testid="quick-add-context">
        Hoje · {organizerName}
      </p>

      {error ? (
        <p
          role="alert"
          data-testid="quick-add-error"
          className="text-sm font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        {hint ? (
          <p
            id="amount-hint"
            data-testid="amount-hint"
            className="text-center text-xs text-muted-foreground"
          >
            {hint}
          </p>
        ) : null}
        <Button
          type="submit"
          block
          disabled={!canRecord}
          aria-disabled={!canRecord}
          data-testid="record-button"
        >
          {saving ? "Salvando…" : "Registrar"}
        </Button>
      </div>
    </form>
  );
}
