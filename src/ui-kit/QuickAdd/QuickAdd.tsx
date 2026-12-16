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
// (`defaultDate`, FR3.5); and the sheet capped to the visible area above the keyboard (FR2). Work
// 261209-usability-quick-wins: the help line above "Registrar" says the first thing missing,
// "Escolha uma categoria" included, is announced and is tied to the button (FR5); the card is a
// visible chip on the line of "Hoje · Casa", starting at the card remembered on this device (FR6);
// the organizer and the card of a successful record are remembered (FR3.2, FR6.2), and
// `onRecorded` tells the card, its invoice month and the installments, for the toast (FR1.1).
// Intent 261206, U7 (F4; BR2.1, BR2.2, BR2.4): "Pago com", only with an active benefit and never in
// an installment purchase. A benefit hides the card chip and, in a shared organizer, locks "De
// quem é" in Só minha; the minimal path still sends nothing new. Intent 261214, U4 (FR6.5, FR9.1;
// mockups.md "Registro rápido"): the common Sheet, with the large amount, the categories as pills
// with their icon (the chosen one in apricot), "Mais opções" as a text link and "Registrar" the
// full width at its foot. The date and the organizer stay on view, as before, so the flow and the
// phone keyboard behave the same.
// Intent 261215 (FR2.1 to FR2.3): the sheet opens with the focus on itself (announced by its title)
// and no field focused, so the phone's keyboard stays closed until the amount is tapped. FR3.1 to
// FR3.5: the date is the "Quando" line, always on view and starting today (or at `defaultDate`),
// with "Hoje", "Ontem" and "Outra data" (the shared DateField), up to 12 months ahead; the old
// "Hoje · Casa" (`quick-add-context`) now shows only the organizer, a button that opens the choice
// of organizer when there is more than one, plain text otherwise.
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import {
  type MemberName,
  type OwnershipChoice,
  ownershipOptions,
  SPLIT,
} from "@/ledger/domain/ownership";
import { type PaidWithOption, PaidWithField } from "@/ui-kit/PaidWithField/PaidWithField";
import { totalFromInstallment } from "@/ledger/domain/installment-rules";
import { formatBRL } from "@/shared-kernel/format-brl";
import {
  addMonths,
  civilDateInSaoPaulo,
  dateInMonth,
  dayOfDate,
  monthOfDate,
} from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { CardDialog, type CardDialogResult, type CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { DateField } from "@/ui-kit/DateField/DateField";
import { formSections } from "@/ui-kit/extension-registry";
import { Icon } from "@/ui-kit/Icon/Icon";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { CategoryIcon } from "@/ui-kit/TransactionRow/category-icon";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import { invoiceMonth as invoiceMonthOf } from "@/cards/domain/invoice-month";
import { readLastRecord, rememberLastRecord } from "./device-memory";
import type { AmountMode, QuickAddCard, RecordedCard, RecordFormContext } from "./form-context";

export type { QuickAddCard, RecordedCard } from "./form-context";

/** What `onRecorded` is told besides the recorded value (FR1.1). */
export interface RecordedInfo {
  organizerId: string;
  /** The card of the expense, its invoice month and installments; null without a card. */
  card: RecordedCard | null;
}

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
  /** Intent 261206, U7 (BR2.1): the benefit that paid it, sent only with one. */
  paidWithBenefitId?: string | null;
}

/** Intent 261206, U7 (BR2.2): Só minha, the only choice of an expense paid with a benefit. */
const MINE: OwnershipChoice = { ownership: "author", ownerMembershipId: null };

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
  onRecorded: (value: T, info: RecordedInfo) => void;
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
  /**
   * U4: the person's active cards (BR17.1). Work 261209-usability-quick-wins (FR6): with at least
   * one, the card chip shows on the line of "Hoje · Casa".
   */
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
  /** Intent 261206, U7 (F4): her active benefits, for "Pago com"; absent or empty hides it. */
  benefits?: PaidWithOption[];
  /** Intent 261206, U7 (F4.1, state preset): the benefit already chosen when it opens. */
  paidWithBenefitId?: string | null;
}

const MAX_CENTS = 999_999_999;
const SAVE_FAILED = "Não foi possível salvar. Seu lançamento continua aqui.";

/**
 * FR6.2: the card remembered on this device, when it is still one of the active cards; otherwise
 * "Sem cartão" (null), also when it was archived or its share ended.
 */
function rememberedCardOf(cards: readonly QuickAddCard[]): string | null {
  const remembered = readLastRecord().cardId;
  return remembered && cards.some((card) => card.cardId === remembered) ? remembered : null;
}

/** FR1.1: the card, invoice month and installments of what was sent, for the toast. */
function recordedCardOf(
  input: QuickAddInput,
  cards: readonly QuickAddCard[],
  purchasedOn: string,
): RecordedCard | null {
  const cardId = input.installments?.cardId ?? input.cardId ?? null;
  const card = cardId ? cards.find((c) => c.cardId === cardId) : undefined;
  if (!card) return null;
  return {
    cardId: card.cardId,
    invoiceMonth: invoiceMonthOf(purchasedOn, card.closingDay),
    installmentCount: input.installments?.count ?? null,
  };
}

const CHIP_SELECT =
  "h-11 max-w-[60%] rounded-full border-[1.5px] border-input bg-card px-3 type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

/** BR14.2: a typed date goes up to the same day 12 months later. */
function maxDate(today: string): string {
  return dateInMonth(addMonths(monthOfDate(today), 12), dayOfDate(today));
}

/**
 * Intent 261214, U4 (FR6.5, FR9.1): the quick record is the common Sheet. The form starts afresh
 * at each opening (a new idempotency key, the order of the categories of that moment): it is
 * mounted with a new key when the sheet opens, and stays mounted while it closes, so the sheet
 * can go down in its own time.
 */
export function QuickAdd<T>(props: QuickAddProps<T>) {
  const [opening, setOpening] = useState(props.open ? 1 : 0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setOpening((count) => count + 1);
  }
  return opening > 0 ? <QuickAddForm key={opening} {...props} /> : null;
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
    open,
    returnFocusTo,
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
    benefits = [],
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
  // Intent 261206, U5 (R-03) opened without a card; work 261209-usability-quick-wins (FR6.2): it
  // opens with the card of the last record on this device, while that card is still active.
  const [cardId, setCardId] = useState<string | null>(() => rememberedCardOf(props.cards ?? []));
  const [installmentCount, setInstallmentCount] = useState(2);
  const [amountMode, setAmountMode] = useState<AmountMode>("total");
  const [cardSheet, setCardSheet] = useState(false);
  const cardChosen = useRef(false);
  const installmentsRef = useRef<HTMLDivElement>(null);
  // Intent 261206, U3 (BR1.1): "Dividida" comes checked and asks for no tap (NFR2.5).
  const [ownership, setOwnership] = useState<OwnershipChoice>(SPLIT);
  const [people, setPeople] = useState<QuickAddPeople | null>(props.people ?? null);
  // Intent 261206, U7 (F4): null is "Conta ou cartão"; a preset benefit only while it is active.
  const [paidWith, setPaidWith] = useState<string | null>(() =>
    benefits.some((b) => b.benefitId === props.paidWithBenefitId)
      ? (props.paidWithBenefitId ?? null)
      : null,
  );
  const lockId = useId();
  const formId = useId();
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
  const shared = (organizer?.kind ?? "personal") === "shared";
  // BR2.2: a benefit locks "De quem é" in Só minha in a shared organizer; the choice made before
  // comes back when "Conta ou cartão" is checked again.
  const locked = paidWith !== null && shared;
  const shownOwnership = locked ? MINE : ownership;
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
  // FR5.2: the first thing missing, in this order: the amount (and its maximum), the category, the
  // card of the installments. Null when nothing is missing.
  const hint =
    amountCents === 0
      ? "Digite um valor"
      : tooLarge
        ? perInstallment
          ? "O total das parcelas passa do valor máximo de R$ 9.999.999,99"
          : "O valor máximo é R$ 9.999.999,99"
        : categoryId === null
          ? "Escolha uma categoria"
          : needsCard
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
      // Intent 261206, U7 (BR2.4): an installment purchase is never paid with a benefit.
      if (value) setPaidWith(null);
      // BR17.5: without a card, the card sheet opens on top.
      if (value && cards.length === 0 && createCard) setCardSheet(true);
    },
    cards,
    cardId,
    setCardId,
    installmentCount,
    setInstallmentCount,
    preview,
    amountMode,
    setAmountMode,
    totalText,
    addCard: () => setCardSheet(true),
    ownershipOptions: choices,
    ownership: shownOwnership,
    setOwnership,
    ownershipLockedBy: locked ? lockId : null,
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
    if (paidWith !== null) {
      // BR2.1, BR2.2: without a card, and Só minha in a shared organizer.
      input.paidWithBenefitId = paidWith;
      if (shared) input.ownership = MINE;
      return input;
    }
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
        // Intent 261206, U7: a record paid with a benefit keeps the card remembered before it.
        const sentCard = input.paidWithBenefitId
          ? cardId
          : (input.installments?.cardId ?? input.cardId ?? null);
        // FR3.2, FR6.2: the organizer and the card ("Sem cartão" too) of this record, on the device.
        rememberLastRecord({ organizerId, cardId: sentCard });
        const purchasedOn = input.occurredOn ?? civilDateInSaoPaulo(new Date());
        onRecorded(result.value, { organizerId, card: recordedCardOf(input, cards, purchasedOn) });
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

  const organizerLabel = organizer?.name ?? organizerName;
  // FR3.5: the organizer can be changed only with more than one and a way to load its options.
  const canChooseOrganizer = Boolean(today) && organizers.length > 1 && loadOptions !== undefined;

  return (
    <Sheet
      title="Novo gasto"
      open={open}
      onOpenChange={onOpenChange}
      stackLevel={0}
      initialFocus="sheet"
      testId="quick-add"
      returnFocus={returnFocusTo ? () => returnFocusTo.current?.focus() : undefined}
      footer={
        <div className="flex flex-col gap-3">
          {error ? (
            <div role="alert" className="flex flex-col gap-2">
              <p data-testid="quick-add-error" className="type-label text-destructive">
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
            {/* FR5.3: always in the DOM, so a change is announced; empty when nothing is missing. */}
            <p
              id="amount-hint"
              aria-live="polite"
              data-testid="amount-hint"
              className="min-h-4 text-center type-caption text-muted-foreground"
            >
              {hint ?? ""}
            </p>
            <Button
              type="submit"
              form={formId}
              variant="accent"
              block
              disabled={!canRecord}
              aria-disabled={!canRecord}
              aria-describedby="amount-hint"
              data-testid="record-button"
              className="h-12"
            >
              {saving ? "Salvando…" : "Registrar"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex flex-col gap-6"
      >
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
                  "motion-press inline-flex h-10 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 type-label",
                  selected
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-transparent bg-muted text-foreground hover:bg-secondary/80",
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
              className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full border-[1.5px] border-input px-3.5 type-label text-foreground hover:bg-muted"
            >
              <Icon name="other" className="size-4" />
              Mais
            </button>
          ) : null}
        </div>

        {/* FR3.1 to FR3.4: the date on its own line, on view without a tap, up to 12 months
            ahead and with no limit before. */}
        {today ? (
          <DateField
            value={date}
            onChange={setDate}
            today={today}
            max={maxDate(today)}
            testId="record-date"
          />
        ) : null}

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* FR3.5: the organizer has its own control, never mixed with the date. */}
            {canChooseOrganizer ? (
              <button
                type="button"
                data-testid="quick-add-context"
                aria-label={`Organizador: ${organizerLabel}`}
                aria-expanded={contextOpen}
                aria-controls="quick-add-context-panel"
                onClick={() => setContextOpen((value) => !value)}
                className="inline-flex min-h-11 items-center gap-1 rounded-full type-label text-foreground underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {organizerLabel}
                <Icon name="expand" className="size-4 text-muted-foreground" />
              </button>
            ) : (
              <p className="type-caption text-muted-foreground">
                <span className="sr-only">Organizador: </span>
                <span data-testid="quick-add-context">{organizerLabel}</span>
              </p>
            )}
            {/* FR6.1, FR6.3: the card chip, only with an active card; never on a recurring
              expense (BR3.1), where it stays at "Sem cartão" and disabled. Intent 261206, U7
              (BR2.2): it goes away while "Pago com" is a benefit. */}
            {cards.length > 0 && paidWith === null ? (
              <select
                aria-label="Cartão"
                value={recurring ? "" : (cardId ?? "")}
                disabled={recurring}
                data-testid="record-card"
                onChange={(event) =>
                  setCardId(event.target.value === "" ? null : event.target.value)
                }
                className={CHIP_SELECT}
              >
                <option value="">Sem cartão</option>
                {cards.map((c) => (
                  <option key={c.cardId} value={c.cardId}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          {cards.length > 0 ? (
            <p
              aria-live="polite"
              data-testid="record-invoice-preview"
              className="type-caption text-muted-foreground"
            >
              {paidWith === null ? (invoicePreview ?? "") : ""}
            </p>
          ) : null}
          {/* Intent 261206, U7 (F4.1, BR2.4): with an active benefit, never with installments. */}
          {benefits.length > 0 && !installments ? (
            <PaidWithField
              options={benefits}
              value={paidWith}
              onChange={setPaidWith}
              locksOwnership={shared}
              lockId={lockId}
              disabled={saving}
            />
          ) : null}
          {canChooseOrganizer && contextOpen ? (
            <div id="quick-add-context-panel" className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 type-label text-foreground">
                Organizador
                <select
                  value={organizerId}
                  data-testid="record-organizer"
                  onChange={(event) => void chooseOrganizer(event.target.value)}
                  className="h-11 rounded-field border-[1.5px] border-input bg-card px-4 type-body text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                >
                  {organizers.map((o) => (
                    <option key={o.organizerId} value={o.organizerId}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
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
                className="min-h-11 self-start rounded-sm type-label text-accent-ink underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
    </Sheet>
  );
}
