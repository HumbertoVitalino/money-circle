"use client";

// Work 261209-usability-quick-wins (FR3, FR1, NFR2): the (+) of the panel. It opens the same quick
// record as the Início, in the organizer of the last expense recorded on this device, or in the
// Pessoal without one (or when that organizer is no longer the person's), with the organizer
// switch and the cards. The form's code is loaded on demand, only after the first tap, so it never
// enters the first part of the panel (NFR2). After a record the person stays on the panel, sees the
// toast (with "Ver fatura" for a purchase on a card, and "Desfazer") and the panel is read again,
// so its blocks count the expense (FR3.3).
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import type { PanelRecordContext, RecordOptions } from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import { installmentPreview, installmentSchedule } from "@/ledger/domain/installment-rules";
import { Button } from "@/ui-kit/Button/Button";
import type { CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { Icon } from "@/ui-kit/Icon/Icon";
import { readLastRecord } from "@/ui-kit/QuickAdd/device-memory";
import type {
  QuickAddCard,
  QuickAddCategory,
  QuickAddInput,
  QuickAddOrganizer,
  QuickAddPeople,
  QuickAddProps,
  QuickAddResult,
  RecordedInfo,
} from "@/ui-kit/QuickAdd/QuickAdd";
import type { PaidWithOption } from "@/ui-kit/PaidWithField/PaidWithField";
import { Toast, type ToastAction, type ToastLink } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, LEDGER_TOASTS } from "../messages";
import { recordedToastOf } from "../recorded-toast";

const QuickAdd = dynamic(() => import("@/ui-kit/QuickAdd/QuickAdd").then((m) => m.QuickAdd), {
  ssr: false,
}) as <T>(props: QuickAddProps<T>) => React.ReactElement | null;

/** BR17.4: the preview of the quick record, from the same rules the database applies. */
const previewOf = (input: Parameters<typeof installmentSchedule>[0]) =>
  installmentPreview(installmentSchedule(input));

/** The toast of a purchase on a card stays longer, to choose between its two actions. */
const CARD_TOAST_MS = 8_000;
const TOAST_MS = 5_000;

export interface PanelQuickAddProps {
  /** Today in São Paulo (BR14.2). */
  today: string;
  contextAction: () => Promise<ActionResult<PanelRecordContext>>;
  recordOptionsAction: (input: { organizerId: string }) => Promise<ActionResult<RecordOptions>>;
  recordAction: (input: QuickAddInput) => Promise<ActionResult<TransactionItem>>;
  undoAction?: (input: {
    organizerId: string;
    transactionId: string;
  }) => Promise<ActionResult<{ undone: boolean }>>;
  createCardAction?: (input: CardDraft) => Promise<ActionResult<CardV1>>;
  /**
   * Intent 261206, U7 (F4.1): [Lançar gasto] of R14. With it, the form opens from an inline button
   * instead of the (+), with this benefit already chosen in "Pago com"; the person still picks the
   * organizer in the form.
   */
  launch?: { benefitId: string; label: string; ariaLabel: string; testId: string };
}

interface FormData {
  organizer: QuickAddOrganizer;
  organizers: QuickAddOrganizer[];
  categories: QuickAddCategory[];
  people: QuickAddPeople | null;
  cards: QuickAddCard[];
  /** Intent 261206, U7 (F4): her active benefits, for "Pago com". */
  benefits: PaidWithOption[];
}

interface Shown {
  message: string;
  link: ToastLink | null;
  /** The record "Desfazer" undoes; null once undone or for a plain message. */
  undo: { organizerId: string; transactionId: string } | null;
  durationMs: number;
}

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

function failureOf(result: { message: string; reason?: string; correlationId?: string }) {
  return {
    ok: false as const,
    message: result.message,
    reason: result.reason,
    correlationId: result.correlationId,
  };
}

const cardOf = (card: CardV1): QuickAddCard => ({
  cardId: card.cardId,
  name: card.name,
  closingDay: card.closingDay,
});

const pickCategories = (list: RecordOptions["expense"]): QuickAddCategory[] =>
  list.map((c) => ({ categoryId: c.categoryId, name: c.name }));

export function PanelQuickAdd({
  today,
  contextAction,
  recordOptionsAction,
  recordAction,
  undoAction,
  createCardAction,
  launch,
}: PanelQuickAddProps) {
  const router = useRouter();
  const fabRef = useRef<HTMLButtonElement>(null);
  const [form, setForm] = useState<FormData | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);

  /** FR3.2: the organizer of the last record on this device, while it is still hers. */
  async function openForm() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const context = await contextAction();
      if (!context.ok) {
        setError(messageOf(context));
        return;
      }
      const remembered = readLastRecord().organizerId;
      const organizers = context.value.organizers;
      const organizer =
        organizers.find((o) => o.organizerId === remembered) ??
        organizers.find((o) => o.organizerId === context.value.personalOrganizerId);
      if (!organizer) {
        setError(APP_MESSAGES.unexpected);
        return;
      }
      const options = await recordOptionsAction({ organizerId: organizer.organizerId });
      if (!options.ok) {
        setError(messageOf(options));
        return;
      }
      setForm({
        organizer,
        organizers,
        categories: pickCategories(options.value.expense),
        people: options.value.people ?? null,
        cards: context.value.cards.map(cardOf),
        benefits: context.value.benefits ?? [],
      });
      setOpen(true);
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setLoading(false);
    }
  }

  const record = useCallback(
    async (input: QuickAddInput): Promise<QuickAddResult<TransactionItem>> => {
      const result = await recordAction(input);
      return result.ok ? result : failureOf(result);
    },
    [recordAction],
  );

  const loadOptions = useCallback(
    async (organizerId: string) => {
      const result = await recordOptionsAction({ organizerId });
      if (!result.ok) return null;
      return { expense: pickCategories(result.value.expense), people: result.value.people ?? null };
    },
    [recordOptionsAction],
  );

  const createCard = useCallback(
    async (draft: CardDraft): Promise<QuickAddResult<QuickAddCard>> => {
      if (!createCardAction) return { ok: false, message: APP_MESSAGES.unexpected };
      const result = await createCardAction(draft);
      return result.ok ? { ok: true, value: cardOf(result.value) } : failureOf(result);
    },
    [createCardAction],
  );

  const dismissToast = useCallback(() => setShown(null), []);

  function onRecorded(item: TransactionItem, info: RecordedInfo) {
    const toast = recordedToastOf({ card: info.card });
    setShown({
      message: toast.message,
      link: toast.invoiceHref
        ? { label: "Ver fatura", href: toast.invoiceHref, testId: "toast-invoice" }
        : null,
      undo: { organizerId: info.organizerId, transactionId: item.transactionId },
      durationMs: toast.invoiceHref ? CARD_TOAST_MS : TOAST_MS,
    });
    // FR3.3: the blocks of the panel read the month again and count the expense.
    router.refresh();
  }

  async function undo(target: { organizerId: string; transactionId: string }) {
    if (!undoAction) return;
    setShown(null);
    try {
      const result = await undoAction(target);
      const message = result.ok ? LEDGER_TOASTS.undone : result.message;
      setShown({ message, link: null, undo: null, durationMs: TOAST_MS });
      if (result.ok) router.refresh();
    } catch {
      setShown({ message: APP_MESSAGES.unexpected, link: null, undo: null, durationMs: TOAST_MS });
    }
  }

  const target = shown?.undo ?? null;
  const undoButton: ToastAction | null =
    target && undoAction
      ? { label: "Desfazer", testId: "toast-undo", onClick: () => void undo(target) }
      : null;

  const trigger = launch ? (
    <span className="contents">
      <Button
        ref={fabRef}
        size="sm"
        variant="ghost"
        aria-label={launch.ariaLabel}
        aria-busy={loading || undefined}
        data-testid={launch.testId}
        onClick={() => void openForm()}
      >
        {launch.label}
      </Button>
      {error ? (
        <span role="alert" className="basis-full text-sm font-medium text-destructive">
          {error}
        </span>
      ) : null}
    </span>
  ) : (
    <div className="fixed inset-x-0 bottom-[calc(1.5rem+var(--bottom-nav-offset,0px))] z-30 mx-auto flex w-full max-w-[480px] flex-col items-end gap-2 px-6">
      {error ? (
        <p
          role="alert"
          data-testid="panel-record-error"
          className="rounded-md bg-card px-4 py-3 text-sm font-medium text-destructive shadow-card"
        >
          {error}
        </p>
      ) : null}
      <Button
        ref={fabRef}
        variant="accent"
        size="fab"
        aria-label="Registrar lançamento"
        aria-busy={loading || undefined}
        data-testid="fab-add"
        onClick={() => void openForm()}
      >
        <Icon name="plus" />
      </Button>
    </div>
  );

  return (
    <>
      {trigger}

      {form ? (
        <QuickAdd<TransactionItem>
          open={open}
          onOpenChange={setOpen}
          organizerId={form.organizer.organizerId}
          organizerName={form.organizer.name}
          categories={form.categories}
          organizers={form.organizers}
          people={form.people}
          cards={form.cards}
          benefits={form.benefits}
          paidWithBenefitId={launch?.benefitId ?? null}
          today={today}
          loadOptions={loadOptions}
          createCard={createCardAction ? createCard : undefined}
          previewOf={previewOf}
          record={record}
          returnFocusTo={fabRef}
          onRecorded={onRecorded}
        />
      ) : null}
      <Toast
        message={shown?.message ?? null}
        onDismiss={dismissToast}
        durationMs={shown?.durationMs ?? TOAST_MS}
        link={shown?.link ?? null}
        action={undoButton}
      />
    </>
  );
}
