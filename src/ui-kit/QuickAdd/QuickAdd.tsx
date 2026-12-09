"use client";

// QuickAdd, the quick record (T4). The minimal path of U1 stays three actions: type the amount
// (in focus), tap a category, tap "Registrar" (F4, BR4.2–BR4.7, NFR2.1, NFR2.4). Since intent
// 261206 (U1: BR4.1, AC1.5.1) it records only expenses, with the expense categories: the income is
// the person's, in Perfil > Rendimentos, and there is no "Saída" / "Entrada" choice. U4 adds, in
// the focus order of the mockup: the line "Hoje · Casa" that opens the
// date and the organizer (BR14.2), and "Mais opções", collapsed by default, with the sections of
// contract 8 (description, "Repetir todo mês", "Parcelar no cartão" with its preview and the card
// sheet on top, BR14.3, BR15.1, BR17.1–BR17.5). The idempotency key is generated when the window
// opens and kept until success, so "Tentar de novo" never duplicates (BR14.7, NFR9.1). Intent
// 261206, U3: "De quem é" (OwnershipChoice) replaces the "Dividida / Individual" of U6 in "Mais
// opções" of a shared organizer, with "Dividida" checked (BR1.1, BR9.1); the minimal path sends
// nothing new (NFR2.5). Intent 261209: "Valor total | Valor da parcela" in "Parcelar no cartão",
// with the total shown and sent (FR4.1, FR4.2); the date of a future month shown in the Início
// (`defaultDate`, FR3.5); and the sheet capped to the visible area above the keyboard (FR2).
import { Dialog } from "radix-ui";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";
import {
  type MemberName,
  type OwnershipChoice,
  ownershipOptions,
  SPLIT,
} from "@/ledger/domain/ownership";
import { totalFromInstallment } from "@/ledger/domain/installment-rules";
import { formatBRL } from "@/shared-kernel/format-brl";
import { addMonths, dateInMonth, dayOfDate, monthOfDate } from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { CardDialog, type CardDialogResult, type CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { formSections } from "@/ui-kit/extension-registry";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import { dayLabel, monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import { invoiceMonth as invoiceMonthOf } from "@/cards/domain/invoice-month";
import type { AmountMode, QuickAddCard, RecordFormContext } from "./form-context";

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
  occurredOn?: string;
  description?: string | null;
  recurring?: boolean;
  installments?: { cardId: string; count: number } | null;
  /** Intent 261206, U5 (F7): the card of a purchase without installments, sent only with one. */
  cardId?: string | null;
  /** Intent 261206, U3: sent only when it is not "Dividida", the server's default (BR1.1). */
  ownership?: OwnershipChoice;
}

/** Intent 261206, U3: who the options of "De quem é" are said for (BR1.4). */
export interface QuickAddPeople {
  viewerMembershipId: string;
  activeMembers: MemberName[];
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
  onRecorded: (value: T, info: { organizerId: string }) => void;
  newKey?: () => string;
  /** Where the focus goes back when the window closes: the (+) button (interaction-spec). */
  returnFocusTo?: RefObject<HTMLElement | null>;
  /** U4: today in São Paulo; with it the chosen date is sent (BR14.2). */
  today?: string;
  /**
   * Intent 261209 (FR3.5): the date the form starts with, when the Início shows a future month;
   * `today` still sets the latest date that can be typed. Today when absent.
   */
  defaultDate?: string;
  /** U4: the organizers the person can choose in "Hoje · Casa" (BR14.2). */
  organizers?: QuickAddOrganizer[];
  /** U4: the expense categories of another organizer; U3 of intent 261206: and its people. */
  loadOptions?: (
    organizerId: string,
  ) => Promise<{ expense: QuickAddCategory[]; people?: QuickAddPeople | null } | null>;
  /** Intent 261206, U3: the people of `organizerId`, in a shared organizer. */
  people?: QuickAddPeople | null;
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
          className="sheet-fit fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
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
  const startDate = (today && props.defaultDate) || today || "";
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

  // U4 state. The order is the one of the opening and does not change while it stays open (F6).
  const [ordered, setOrdered] = useState(props.categories);
  const [organizerId, setOrganizerId] = useState(props.organizerId);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [date, setDate] = useState(startDate);
  const [contextOpen, setContextOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [recurring, setRecurringState] = useState(false);
  const [installments, setInstallmentsState] = useState(false);
  const [cards, setCards] = useState<QuickAddCard[]>(props.cards ?? []);
  // Intent 261206, U5 (R-03): the quick record always opens without a card ("Sem cartão").
  const [cardId, setCardId] = useState<string | null>(null);
  const [installmentCount, setInstallmentCount] = useState(2);
  const [amountMode, setAmountMode] = useState<AmountMode>("total");
  const [cardSheet, setCardSheet] = useState(false);
  const cardChosen = useRef(false);
  const installmentsRef = useRef<HTMLDivElement>(null);
  // Intent 261206, U3 (BR1.1): "Dividida" comes checked and asks for no tap (NFR2.5).
  const [ownership, setOwnership] = useState<OwnershipChoice>(SPLIT);
  const [people, setPeople] = useState<QuickAddPeople | null>(props.people ?? null);
  const choices = useMemo(
    () =>
      people
        ? ownershipOptions({
            viewerMembershipId: people.viewerMembershipId,
            // In the quick record the viewer is the author.
            author: { membershipId: people.viewerMembershipId, name: "" },
            activeMembers: people.activeMembers,
          })
        : [],
    [people],
  );

  const organizer = organizers.find((o) => o.organizerId === organizerId);
  const visible = showAll ? ordered : ordered.slice(0, QUICK_RECORD_VISIBLE);
  const hidden = ordered.length - QUICK_RECORD_VISIBLE;
  // Intent 261209 (FR4.1 to FR4.3, NFR5): in "Valor da parcela" the field holds each installment's
  // value and the total sent is that value times the count, in integer cents.
  const perInstallment = installments && amountMode === "installment";
  const total = perInstallment
    ? totalFromInstallment(amountCents, installmentCount)
    : { ok: true as const, value: amountCents };
  const totalCents = total.ok ? total.value : null;
  const tooLarge = perInstallment
    ? !total.ok && total.error.reason === "amount.max"
    : amountCents > MAX_CENTS;
  const needsCard = installments && cardId === null;
  const canRecord =
    amountCents > 0 &&
    totalCents !== null &&
    !tooLarge &&
    categoryId !== null &&
    !saving &&
    !loadingOptions &&
    !needsCard;
  const hint =
    amountCents === 0
      ? "Digite um valor"
      : tooLarge
        ? perInstallment
          ? "O total das parcelas passa do valor máximo de R$ 9.999.999,99"
          : "O valor máximo é R$ 9.999.999,99"
        : // Intent 261206, U5 (R-03): the card list starts at "Sem cartão", also for installments.
          needsCard
          ? "Escolha o cartão das parcelas"
          : null;

  const card = cards.find((c) => c.cardId === cardId) ?? null;
  const preview = useMemo(() => {
    if (
      !installments ||
      !card ||
      !previewOf ||
      totalCents === null ||
      totalCents < installmentCount ||
      tooLarge
    ) {
      return null;
    }
    return previewOf({
      purchasedOn: date || today || "",
      closingDay: card.closingDay,
      totalAmountCents: totalCents,
      installmentCount,
    });
  }, [installments, card, previewOf, totalCents, installmentCount, tooLarge, date, today]);
  // Intent 261206, U5 (F7, BR3.3): the invoice a purchase without installments goes to.
  const purchasedOn = date || today || "";
  const invoicePreview =
    card && !installments && !recurring && purchasedOn
      ? `Entra na fatura de ${monthTitle(invoiceMonthOf(purchasedOn, card.closingDay)).toLowerCase()}`
      : null;
  const totalText =
    perInstallment && totalCents !== null && amountCents > 0
      ? `Total: ${formatBRL(totalCents)}`
      : null;

  async function chooseOrganizer(next: string) {
    if (next === organizerId || !loadOptions) return;
    setOrganizerId(next);
    setCategoryId(null);
    setOwnership(SPLIT);
    setPeople(null);
    setLoadingOptions(true);
    setError(null);
    try {
      const options = await loadOptions(next);
      if (options) {
        setOrdered(options.expense);
        setPeople(options.people ?? null);
      } else setError(SAVE_FAILED);
    } catch {
      setError("Não foi possível carregar as categorias. Tente de novo.");
    } finally {
      setLoadingOptions(false);
    }
  }

  const ctx: RecordFormContext = {
    mode: "create",
    kind: "expense",
    description,
    setDescription,
    recurring,
    setRecurring: (value) => {
      setRecurringState(value);
      if (value) {
        setInstallmentsState(false);
        // Intent 261206, U5 (BR3.1): a recurring expense never goes on a card.
        setCardId(null);
      }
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
    invoicePreview,
    installmentCount,
    setInstallmentCount,
    preview,
    amountMode,
    setAmountMode,
    totalText,
    addCard: () => setCardSheet(true),
    ownershipOptions: choices,
    ownership,
    setOwnership,
  };
  const sectionContext = {
    organizerKind: organizer?.kind ?? ("personal" as const),
    activeMemberCount: organizer?.activeMemberCount ?? 1,
  };
  const sections = formSections({ ...sectionContext, mode: "create" });
  const ownershipShown =
    sections.some((section) => section.id === "ownership") && choices.length > 0;

  function inputOf(): QuickAddInput | null {
    if (!canRecord || categoryId === null || totalCents === null) return null;
    // FR4.2: the server always receives the total.
    const input: QuickAddInput = {
      organizerId,
      amountCents: totalCents,
      categoryId,
      idempotencyKey,
    };
    if (today) input.occurredOn = date || today;
    if (description.trim()) input.description = description.trim();
    if (recurring) input.recurring = true;
    if (installments && cardId) {
      input.installments = { cardId, count: installmentCount };
    } else if (cardId && !recurring) {
      input.cardId = cardId;
    }
    if (ownershipShown && ownership.ownership !== "split") input.ownership = ownership;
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
        onRecorded(result.value, { organizerId });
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
      <Dialog.Title className="text-lg leading-[26px] font-semibold">Novo gasto</Dialog.Title>

      <AmountField
        label={perInstallment ? "Valor da parcela em reais" : undefined}
        value={amountText}
        onValueChange={(text, cents) => {
          setAmountText(text);
          setAmountCents(cents);
        }}
        onEnter={() => focusChip(0)}
        describedBy={hint ? "amount-hint" : undefined}
        invalid={tooLarge}
      />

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
                onChange={(event) => setDate(event.target.value || startDate)}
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
          variant="cta"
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
