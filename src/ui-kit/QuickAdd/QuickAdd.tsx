"use client";

// QuickAdd, the quick record (T4). The minimal path of U1 stays three actions: type the amount
// (in focus), tap a category, tap "Registrar" (F4, BR4.2–BR4.7, NFR2.1, NFR2.4). U4 adds, in the
// focus order of the mockup: "Saída" / "Entrada" (BR14.1), the line "Hoje · Casa" that opens the
// date and the organizer (BR14.2), and "Mais opções", collapsed by default, with the sections of
// contract 8 (description, "Repetir todo mês", "Parcelar no cartão" with its preview and the card
// sheet on top, BR14.3, BR15.1, BR17.1–BR17.5). The idempotency key is generated when the window
// opens and kept until success, so "Tentar de novo" never duplicates (BR14.7, NFR9.1). U6 adds
// "Dividida / Individual" to "Mais opções" of a shared organizer with 2 or more members, with
// "Dividida" checked (BR20.7, AC5.3.1); the minimal path sends nothing new (NFR2.5).
import { Dialog } from "radix-ui";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { addMonths, dateInMonth, dayOfDate, monthOfDate } from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { CardDialog, type CardDialogResult, type CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { formSections } from "@/ui-kit/extension-registry";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import { dayLabel } from "@/ui-kit/TransactionRow/group-by-day";
import type { QuickAddCard, RecordFormContext } from "./form-context";

export type { QuickAddCard } from "./form-context";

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
  /** U4: sent only when they leave the defaults of the minimal path. */
  kind?: "expense" | "income";
  occurredOn?: string;
  description?: string | null;
  recurring?: boolean;
  installments?: { cardId: string; count: number } | null;
  /** U6 (BR20.7): sent only for "Individual"; "Dividida" is the server's default. */
  splitMode?: "individual";
}

export type QuickAddResult<T> =
  { ok: true; value: T } | { ok: false; message: string; reason?: string; correlationId?: string };

export interface QuickAddOrganizer {
  organizerId: string;
  name: string;
  kind: "personal" | "shared";
  activeMemberCount: number;
}

export interface QuickAddProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizerId: string;
  organizerName: string;
  categories: QuickAddCategory[];
  record: (input: QuickAddInput) => Promise<QuickAddResult<T>>;
  onRecorded: (value: T, info: { kind: "expense" | "income"; organizerId: string }) => void;
  newKey?: () => string;
  /** Where the focus goes back when the window closes: the (+) button (interaction-spec). */
  returnFocusTo?: RefObject<HTMLElement | null>;
  /** U4: today in São Paulo; with it the chosen date is sent (BR14.2). */
  today?: string;
  /** U4: the income categories of the current organizer, the most used first (BR14.1). */
  incomeCategories?: QuickAddCategory[];
  /** U4: the organizers the person can choose in "Hoje · Casa" (BR14.2). */
  organizers?: QuickAddOrganizer[];
  /** U4: the categories of another organizer. */
  loadOptions?: (
    organizerId: string,
  ) => Promise<{ expense: QuickAddCategory[]; income: QuickAddCategory[] } | null>;
  /** U4: the person's active cards (BR17.1). */
  cards?: QuickAddCard[];
  /** U4: the card sheet on top (BR17.5). */
  createCard?: (draft: CardDraft) => Promise<CardDialogResult<QuickAddCard>>;
  /** U4: the text of BR17.4 for the chosen amount, date, card and count. */
  previewOf?: (input: {
    purchasedOn: string;
    closingDay: number;
    totalAmountCents: number;
    installmentCount: number;
  }) => string;
}

const MAX_CENTS = 999_999_999;
const SAVE_FAILED = "Não foi possível salvar. Seu lançamento continua aqui.";

/** BR14.2: a typed date goes up to the same day 12 months later. */
function maxDate(today: string): string {
  return dateInMonth(addMonths(monthOfDate(today), 12), dayOfDate(today));
}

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
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[100dvh] w-full max-w-[480px] overflow-y-auto rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          {open ? <QuickAddForm {...props} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function useChipKeys(chipsRef: RefObject<HTMLDivElement | null>) {
  const focusChip = useCallback(
    (index: number) => {
      const chips = chipsRef.current?.querySelectorAll<HTMLButtonElement>("button[data-chip]");
      if (!chips || chips.length === 0) return;
      chips[(index + chips.length) % chips.length]?.focus();
    },
    [chipsRef],
  );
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
  return { focusChip, handleChipKeys };
}

function QuickAddForm<T>(props: QuickAddProps<T>) {
  const {
    organizerName,
    record,
    onRecorded,
    onOpenChange,
    newKey = () => crypto.randomUUID(),
    today,
    organizers = [],
    loadOptions,
    createCard,
    previewOf,
  } = props;
  const [amountText, setAmountText] = useState("");
  const [amountCents, setAmountCents] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  // One key per opening of the quick record (Q3); kept on failures.
  const [idempotencyKey] = useState(newKey);
  const chipsRef = useRef<HTMLDivElement>(null);
  const { focusChip, handleChipKeys } = useChipKeys(chipsRef);

  // U4 state.
  const [kind, setKind] = useState<"expense" | "income">("expense");
  // The order is the one of the opening and does not change while it stays open (F6).
  const [lists, setLists] = useState({
    expense: props.categories,
    income: props.incomeCategories ?? [],
  });
  const [organizerId, setOrganizerId] = useState(props.organizerId);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [date, setDate] = useState(today ?? "");
  const [contextOpen, setContextOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [recurring, setRecurringState] = useState(false);
  const [installments, setInstallmentsState] = useState(false);
  const [cards, setCards] = useState<QuickAddCard[]>(props.cards ?? []);
  const [cardId, setCardId] = useState<string | null>(props.cards?.[0]?.cardId ?? null);
  const [installmentCount, setInstallmentCount] = useState(2);
  const [cardSheet, setCardSheet] = useState(false);
  const cardChosen = useRef(false);
  const installmentsRef = useRef<HTMLDivElement>(null);
  // U6 (BR20.7, AC5.3.1): "Dividida" comes checked and asks for no tap (NFR2.5).
  const [splitMode, setSplitMode] = useState<"split" | "individual">("split");

  const organizer = organizers.find((o) => o.organizerId === organizerId);
  const ordered = lists[kind];
  const visible = showAll ? ordered : ordered.slice(0, QUICK_RECORD_VISIBLE);
  const hidden = ordered.length - QUICK_RECORD_VISIBLE;
  const tooLarge = amountCents > MAX_CENTS;
  const needsCard = installments && kind === "expense" && cardId === null;
  const canRecord =
    amountCents > 0 && !tooLarge && categoryId !== null && !saving && !loadingOptions && !needsCard;
  const hint =
    amountCents === 0 ? "Digite um valor" : tooLarge ? "O valor máximo é R$ 9.999.999,99" : null;

  const card = cards.find((c) => c.cardId === cardId) ?? null;
  const preview = useMemo(() => {
    if (!installments || !card || !previewOf || amountCents < installmentCount || tooLarge) {
      return null;
    }
    return previewOf({
      purchasedOn: date || today || "",
      closingDay: card.closingDay,
      totalAmountCents: amountCents,
      installmentCount,
    });
  }, [installments, card, previewOf, amountCents, installmentCount, tooLarge, date, today]);

  function chooseKind(next: "expense" | "income") {
    if (next === kind) return;
    setKind(next);
    setCategoryId(null);
    setShowAll(false);
    if (next === "income") setInstallmentsState(false);
  }

  async function chooseOrganizer(next: string) {
    if (next === organizerId || !loadOptions) return;
    setOrganizerId(next);
    setCategoryId(null);
    setSplitMode("split");
    setLoadingOptions(true);
    setError(null);
    try {
      const options = await loadOptions(next);
      if (options) setLists(options);
      else setError(SAVE_FAILED);
    } catch {
      setError("Não foi possível carregar as categorias. Tente de novo.");
    } finally {
      setLoadingOptions(false);
    }
  }

  const ctx: RecordFormContext = {
    mode: "create",
    kind,
    description,
    setDescription,
    recurring,
    setRecurring: (value) => {
      setRecurringState(value);
      if (value) setInstallmentsState(false);
    },
    installments,
    setInstallments: (value) => {
      setInstallmentsState(value);
      if (value) setRecurringState(false);
      // BR17.5: without a card, the card sheet opens on top.
      if (value && cards.length === 0 && createCard) setCardSheet(true);
    },
    cards,
    cardId,
    setCardId,
    installmentCount,
    setInstallmentCount,
    preview,
    addCard: () => setCardSheet(true),
    splitMode,
    setSplitMode,
  };
  const sectionContext = {
    organizerKind: organizer?.kind ?? ("personal" as const),
    activeMemberCount: organizer?.activeMemberCount ?? 1,
  };
  const sections = formSections({ ...sectionContext, mode: "create" });
  const splitShown = sections.some((section) => section.id === "split-mode");

  function inputOf(): QuickAddInput | null {
    if (!canRecord || categoryId === null) return null;
    const input: QuickAddInput = { organizerId, amountCents, categoryId, idempotencyKey };
    if (kind === "income") input.kind = "income";
    if (today) input.occurredOn = date || today;
    if (description.trim()) input.description = description.trim();
    if (recurring) input.recurring = true;
    if (installments && kind === "expense" && cardId) {
      input.installments = { cardId, count: installmentCount };
    }
    if (splitShown && kind === "expense" && splitMode === "individual") {
      input.splitMode = "individual";
    }
    return input;
  }

  async function submit() {
    const input = inputOf();
    if (!input) return;
    setSaving(true);
    setError(null);
    setCanRetry(false);
    try {
      const result = await record(input);
      if (result.ok) {
        onRecorded(result.value, { kind, organizerId });
        onOpenChange(false);
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
      setCanRetry(result.correlationId !== undefined);
    } catch {
      // Network failure: the fields and the key stay, so "Tentar de novo" does not duplicate.
      setError(SAVE_FAILED);
      setCanRetry(true);
    } finally {
      setSaving(false);
    }
  }

  const contextLabel = `${today && date ? dayLabel(date, today) : "Hoje"} · ${organizer?.name ?? organizerName}`;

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

      <div className="flex gap-2" role="radiogroup" aria-label="Tipo">
        {(
          [
            ["expense", "Saída"],
            ["income", "Entrada"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={kind === value}
            data-testid={`kind-${value}`}
            disabled={value === "income" && !props.incomeCategories}
            onClick={() => chooseKind(value)}
            className={cn(
              "rounded-sm px-3 py-1.5 text-[13px] font-medium",
              kind === value
                ? "bg-primary text-primary-foreground"
                : "border border-input text-foreground hover:bg-accent",
              value === "income" && !props.incomeCategories && "hidden",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        ref={chipsRef}
        role="group"
        aria-label="Categoria"
        aria-busy={loadingOptions}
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
              disabled={loadingOptions}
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

      <div className="flex flex-col gap-3">
        {today ? (
          <button
            type="button"
            data-testid="quick-add-context"
            aria-expanded={contextOpen}
            aria-controls="quick-add-context-panel"
            onClick={() => setContextOpen((value) => !value)}
            className="self-start rounded-sm text-xs text-muted-foreground underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {contextLabel}
          </button>
        ) : (
          <p className="text-xs text-muted-foreground" data-testid="quick-add-context">
            Hoje · {organizerName}
          </p>
        )}
        {today && contextOpen ? (
          <div id="quick-add-context-panel" className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Data
              <input
                type="date"
                value={date}
                max={maxDate(today)}
                required
                data-testid="record-date"
                onChange={(event) => setDate(event.target.value || today)}
                className="h-11 rounded-md border border-input bg-card px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            {organizers.length > 1 && loadOptions ? (
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Organizador
                <select
                  value={organizerId}
                  data-testid="record-organizer"
                  onChange={(event) => void chooseOrganizer(event.target.value)}
                  className="h-11 rounded-md border border-input bg-card px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {organizers.map((o) => (
                    <option key={o.organizerId} value={o.organizerId}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}

        {today ? (
          <>
            <button
              type="button"
              data-testid="more-options"
              aria-expanded={moreOpen}
              aria-controls="quick-add-more"
              onClick={() => setMoreOpen((value) => !value)}
              className="self-start rounded-sm text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Mais opções
            </button>
            {moreOpen ? (
              <div id="quick-add-more" ref={installmentsRef} className="flex flex-col gap-4">
                {sections.map((section) => (
                  <section.Component key={section.id} ctx={ctx} />
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="flex flex-col gap-2">
          <p data-testid="quick-add-error" className="text-sm font-medium text-destructive">
            {error}
          </p>
          {canRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="quick-add-retry"
              disabled={!canRecord}
              onClick={() => void submit()}
            >
              Tentar de novo
            </Button>
          ) : null}
        </div>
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

      {cardSheet && createCard ? (
        <CardDialog<QuickAddCard>
          title="Novo cartão"
          save={createCard}
          onSaved={(saved) => {
            cardChosen.current = true;
            setCards((current) => [...current, saved]);
            setCardId(saved.cardId);
            setInstallmentsState(true);
          }}
          onClose={() => {
            setCardSheet(false);
            // Closed without a card: "Parcelar no cartão" goes back off; the rest stays typed.
            if (!cardChosen.current && cards.length === 0) setInstallmentsState(false);
            cardChosen.current = false;
          }}
          returnFocus={() =>
            installmentsRef.current
              ?.querySelector<HTMLElement>("[data-testid='record-installments']")
              ?.focus()
          }
        />
      ) : null}
    </form>
  );
}
