"use client";

// Home of the organizer (T3/T5): the organizer switcher (U3) and Perfil at the top, the tabs
// ("Lançamentos", and "Membros" in shared organizers), the month list and the floating (+) that
// opens the quick record (T4). U4: the full quick record (date and organizer, Mais opções, cards)
// and the toast "Gasto registrado." with "Desfazer" for 5 s (BR14.1, BR14.4); each row opens the
// edit screen (T6). U5: the BalanceCard of the month on top (F1, BR19.1) and the month navigation
// shared with the summary, "?mes=YYYY-MM" (F3, BR19.6). The quick record code is loaded after the
// first paint, outside the first-render path (performance-design NFR1.1, NFR1.2). Intent 261206
// (U1: BR4.1, F11): expenses only, and the pending-income band is gone with the income per
// membership; U3: the marks of "de quem é" (BR7.3) and the people of "De quem é" for the quick
// record (BR1.4); U4: the top shows "Saídas do mês", "Minha parte" in a shared organizer and what
// stayed out of the total (R8, BR7.1 to BR7.4), and "< Painel" goes back to the panel. Intent
// 261209: ">" reaches future months up to `lastMonth` (FR3.1), and in a future month the quick
// record starts with a date of that month (FR3.5); the (+) and "Registrar" are the apricot call to
// action (intent 261214, FR1.4). Work 261209-usability-quick-wins: a purchase on a card
// names its invoice in the toast, with "Ver fatura" next to "Desfazer", for 8 s (FR1.1, FR1.2);
// the (+) stays above the bottom navigation bar (FR2.4). Intent 261214, U4 (FR6.1, FR6.2, FR7.1;
// mockups.md "Lançamentos" and "Estado vazio"): the title of the screen, with the switcher under it
// (OrganizerHeader). One apricot action per screen: in an empty month it is "Registrar gasto", as in
// the mockup, and the (+), which does the same, stays calm in sand until there is an expense.
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import type { RecordOptions } from "@/app/_server/ledger-use-cases";
import type { OrganizerTopData } from "@/app/_server/personal-balance-use-cases";
import type { HomeData, TransactionItem, TransactionPage } from "@/app/_server/use-cases";
import { installmentPreview, installmentSchedule } from "@/ledger/domain/installment-rules";
import { defaultDateInMonth } from "@/ledger/domain/transaction-rules";
import { BalanceCard } from "@/ui-kit/BalanceCard/BalanceCard";
import { Button } from "@/ui-kit/Button/Button";
import type { CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { Icon } from "@/ui-kit/Icon/Icon";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { OrganizerTabs } from "@/ui-kit/OrganizerTabs/OrganizerTabs";
import type {
  QuickAddCard,
  QuickAddInput,
  QuickAddProps,
  QuickAddResult,
} from "@/ui-kit/QuickAdd/QuickAdd";
import { Toast, type ToastAction, type ToastLink } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, LEDGER_TOASTS } from "../messages";
import { PanelLink } from "../PanelLink";
import { recordedToastOf } from "../recorded-toast";
import { OrganizerHeader } from "../ScreenHeader";
import { TransactionList } from "./TransactionList";

const loadQuickAdd = () => import("@/ui-kit/QuickAdd/QuickAdd");
const QuickAdd = dynamic(() => loadQuickAdd().then((module) => module.QuickAdd), {
  ssr: false,
}) as <T>(props: QuickAddProps<T>) => React.ReactElement | null;

/** BR17.4: the preview of the quick record, from the same rules the database applies. */
const previewOf = (input: Parameters<typeof installmentSchedule>[0]) =>
  installmentPreview(installmentSchedule(input));

export interface HomeScreenProps {
  data: HomeData;
  /** Intent 261206, U4 (F9): "Saídas do mês", "Minha parte" and what stayed out (R8). */
  top?: OrganizerTopData | null;
  today: string;
  /** U3: the OrganizerSwitcher in place of the organizer's name. */
  switcher?: ReactNode;
  /** Intent 261220 (FR2.3, FR6.1): the invitation, in a shared organizer (InviteHere). */
  invite?: ReactNode;
  recordAction: (input: QuickAddInput) => Promise<ActionResult<TransactionItem>>;
  loadMoreAction: (input: {
    organizerId: string;
    month: string;
    cursor: string;
  }) => Promise<ActionResult<TransactionPage>>;
  /** U4 (BR14.4): "Desfazer" in the toast. */
  undoAction?: (input: {
    organizerId: string;
    transactionId: string;
  }) => Promise<ActionResult<{ undone: boolean }>>;
  /** U4 (BR14.2): the categories of the organizer chosen in "Hoje · Casa". */
  recordOptionsAction?: (input: { organizerId: string }) => Promise<ActionResult<RecordOptions>>;
  /** U4 (BR17.5): the card sheet on top of the quick record. */
  createCardAction?: (input: CardDraft) => Promise<ActionResult<CardV1>>;
}

interface Recorded {
  message: string;
  organizerId: string;
  transactionId: string;
  /** FR1.2: "Ver fatura" of a purchase on a card, or null. */
  invoiceHref: string | null;
}

/** The toast of a purchase on a card stays longer, to choose between its two actions. */
const CARD_TOAST_MS = 8_000;
const TOAST_MS = 5_000;

function failureOf(result: { message: string; reason?: string; correlationId?: string }) {
  return {
    ok: false as const,
    message: result.message,
    reason: result.reason,
    correlationId: result.correlationId,
  };
}

export function HomeScreen({
  data,
  top,
  today,
  switcher,
  invite,
  recordAction,
  loadMoreAction,
  undoAction,
  recordOptionsAction,
  createCardAction,
}: HomeScreenProps) {
  const [items, setItems] = useState(data.page.items);
  const [cursor, setCursor] = useState(data.page.nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [recorded, setRecorded] = useState<Recorded | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  // Who opened the quick record, the (+) or "Registrar gasto": the focus goes back to it.
  const openerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const currentMonth = data.currentMonth ?? data.month;

  // Prefetch the quick record once the home has painted (NFR1.2).
  useEffect(() => {
    const timer = setTimeout(() => void loadQuickAdd(), 0);
    return () => clearTimeout(timer);
  }, []);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const result = await loadMoreAction({
        organizerId: data.organizer.organizerId,
        month: data.month,
        cursor,
      });
      if (result.ok) {
        setItems((current) => [...current, ...result.value.items]);
        setCursor(result.value.nextCursor);
      } else {
        setLoadError(true);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, loadingMore, loadMoreAction, data.organizer.organizerId, data.month]);

  const record = useCallback(
    async (input: QuickAddInput): Promise<QuickAddResult<TransactionItem>> => {
      const result = await recordAction(input);
      return result.ok ? result : failureOf(result);
    },
    [recordAction],
  );

  const loadOptions = useCallback(
    async (organizerId: string) => {
      if (!recordOptionsAction) return null;
      const result = await recordOptionsAction({ organizerId });
      if (!result.ok) return null;
      const pick = (list: RecordOptions["expense"]) =>
        list.map((c) => ({ categoryId: c.categoryId, name: c.name }));
      return { expense: pick(result.value.expense), people: result.value.people ?? null };
    },
    [recordOptionsAction],
  );

  const createCard = useCallback(
    async (draft: CardDraft): Promise<QuickAddResult<QuickAddCard>> => {
      if (!createCardAction) return { ok: false, message: APP_MESSAGES.unexpected };
      const result = await createCardAction(draft);
      return result.ok
        ? {
            ok: true,
            value: {
              cardId: result.value.cardId,
              name: result.value.name,
              closingDay: result.value.closingDay,
            },
          }
        : failureOf(result);
    },
    [createCardAction],
  );

  const openQuickAdd = useCallback((opener: HTMLButtonElement) => {
    openerRef.current = opener;
    setOpen(true);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
    setRecorded(null);
  }, []);

  async function undo(target: Recorded) {
    if (!undoAction) return;
    setRecorded(null);
    try {
      const result = await undoAction({
        organizerId: target.organizerId,
        transactionId: target.transactionId,
      });
      if (result.ok) {
        setItems((current) => current.filter((i) => i.transactionId !== target.transactionId));
        setToast(LEDGER_TOASTS.undone);
        router.refresh();
      } else {
        setToast(result.message);
      }
    } catch {
      setToast(APP_MESSAGES.unexpected);
    }
  }

  const undoButton: ToastAction | null =
    recorded && undoAction
      ? { label: "Desfazer", testId: "toast-undo", onClick: () => void undo(recorded) }
      : null;
  const invoiceLink: ToastLink | null = recorded?.invoiceHref
    ? { label: "Ver fatura", href: recorded.invoiceHref, testId: "toast-invoice" }
    : null;

  return (
    <>
      <PanelLink />
      <OrganizerHeader
        title="Lançamentos"
        organizerName={data.organizer.name}
        switcher={switcher}
        underBackLink
      />

      <OrganizerTabs
        current="transactions"
        organizerKind={data.organizer.kind}
        activeMemberCount={data.organizer.activeMemberCount}
        month={data.month !== currentMonth ? data.month : null}
      />

      <main className="flex-1">
        <MonthNav
          month={data.month}
          currentMonth={currentMonth}
          lastMonth={data.lastMonth}
          onChange={(month) =>
            router.push(month === currentMonth ? "/inicio" : `/inicio?mes=${month}`)
          }
        />
        {invite}
        {data.balance ? (
          <BalanceCard
            month={data.month}
            expenseCents={top?.expenseCents ?? data.balance.expenseCents}
            outsideTotalCents={top?.outsideTotalCents ?? 0}
            myShare={top?.myShare ?? null}
          />
        ) : null}
        <TransactionList
          items={items}
          today={today}
          hasMore={cursor !== null}
          loadingMore={loadingMore}
          loadError={loadError}
          onLoadMore={() => void loadMore()}
          onRecord={openQuickAdd}
        />
      </main>

      <div className="fixed inset-x-0 bottom-[calc(1.5rem+var(--bottom-nav-offset,0px))] z-(--layer-fab) mx-auto flex w-full max-w-[480px] justify-end px-6">
        <Button
          ref={fabRef}
          variant={items.length === 0 && !loadError ? "secondary" : "accent"}
          size="fab"
          aria-label="Registrar lançamento"
          data-testid="fab-add"
          onClick={(event) => openQuickAdd(event.currentTarget)}
        >
          <Icon name="plus" />
        </Button>
      </div>

      <QuickAdd<TransactionItem>
        open={open}
        onOpenChange={setOpen}
        organizerId={data.organizer.organizerId}
        organizerName={data.organizer.name}
        categories={data.categories.map((c) => ({ categoryId: c.categoryId, name: c.name }))}
        organizers={data.organizers}
        people={data.people ?? null}
        cards={data.cards}
        benefits={data.benefits}
        today={today}
        defaultDate={defaultDateInMonth(data.month, today) ?? undefined}
        loadOptions={recordOptionsAction ? loadOptions : undefined}
        createCard={createCardAction ? createCard : undefined}
        previewOf={previewOf}
        record={record}
        returnFocusTo={openerRef}
        onRecorded={(item, info) => {
          // "Registrar gasto" leaves with the empty state: the focus goes to the (+).
          openerRef.current = fabRef.current;
          // Only a row of this organizer and month joins the list (BR14.8).
          if (
            info.organizerId === data.organizer.organizerId &&
            item.occurredOn.startsWith(data.month)
          ) {
            setItems((current) => [item, ...current]);
          }
          // FR1.1 to FR1.3: the invoice of a purchase on a card, or "Gasto registrado.".
          const shown = recordedToastOf({ card: info.card });
          setToast(shown.message);
          setRecorded({
            message: shown.message,
            organizerId: info.organizerId,
            transactionId: item.transactionId,
            invoiceHref: shown.invoiceHref,
          });
          // The page brings the categories ordered by use (BR7.1): read them again for the
          // next opening. The list above keeps its own state.
          router.refresh();
        }}
      />
      <Toast
        message={toast}
        onDismiss={dismissToast}
        durationMs={invoiceLink ? CARD_TOAST_MS : TOAST_MS}
        link={invoiceLink}
        action={undoButton}
      />
    </>
  );
}
