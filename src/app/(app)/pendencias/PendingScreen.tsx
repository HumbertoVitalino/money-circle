"use client";

// Pendências (intent 261206, U4; R7, F8, BR6.1 to BR6.6): one screen with the sections that have
// items. Each action goes through the ledger's own Server Actions (U3), which revalidate the panel
// (NFR9.1); an expense that changed meanwhile (CONFLICT) reads the list again. A recurring expense
// is decided or deleted only in this occurrence; a purchase in installments is decided and deleted
// as a whole (BR6.1). "Abrir a Divisão" makes the organizer the current one first (BR6.3).
import { useRouter } from "next/navigation";
import { useRef } from "react";
import type { PendingData, PendingExpenseView } from "@/app/_server/personal-balance-use-cases";
import {
  type PendingExpenseItem,
  PendingList,
  type PendingOutcome,
} from "@/ui-kit/PendingList/PendingList";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, CARD_TOASTS, LEDGER_TOASTS } from "../messages";
import { PanelLink } from "../PanelLink";

/** BR6.6: the ledger answers at most 100 items per list. */
export const PENDING_LIMIT = 100;

type ExpenseInput = { organizerId: string; transactionId: string };
type Answer = Promise<ActionResult<unknown>>;

export interface PendingScreenProps {
  data: PendingData;
  confirmAction: (input: ExpenseInput & { revision: number }) => Answer;
  refuseAction: (input: ExpenseInput & { revision: number }) => Answer;
  decideRefusedAction: (
    input: ExpenseInput & { decision: "author" | "split"; scope?: "only" | "forward" },
  ) => Answer;
  deleteAction: (input: ExpenseInput & { scope?: "only" | "forward" }) => Answer;
  deletePurchaseAction: (input: ExpenseInput) => Answer;
  switchAction: (input: { organizerId: string }) => Promise<ActionResult<void>>;
  /** Intent 261206, U5 (F5): [Aceitar] and [Recusar] of a card invitation. */
  answerCardInviteAction: (input: { cardId: string; answer: "accept" | "refuse" }) => Answer;
}

/** The item PendingList shows for one expense of the ledger. */
export function pendingItemOf(expense: PendingExpenseView): PendingExpenseItem {
  return {
    transactionId: expense.transactionId,
    organizerId: expense.organizerId,
    organizerName: expense.organizerName,
    description: expense.description,
    categoryName: null,
    amountCents: expense.amountCents,
    occurredOn: expense.occurredOn,
    authorLabel: expense.authorLabel,
    ownerLabel: expense.ownerLabel,
    installment: expense.installment,
    recurring: expense.recurring,
  };
}

/** The answer of an action as PendingList reads it. */
export function outcomeOf(result: ActionResult<unknown>, success: string): PendingOutcome {
  if (result.ok) return { ok: true, message: success };
  const message = result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
  return { ok: false, message, changed: result.kind === "conflict" || result.kind === "not_found" };
}

export function PendingScreen({
  data,
  confirmAction,
  refuseAction,
  decideRefusedAction,
  deleteAction,
  deletePurchaseAction,
  switchAction,
  answerCardInviteAction,
}: PendingScreenProps) {
  const router = useRouter();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const byId = new Map(
    [...data.toConfirm, ...data.refused].map((expense) => [expense.transactionId, expense]),
  );

  async function run(work: () => Answer, success: string): Promise<PendingOutcome> {
    try {
      const outcome = outcomeOf(await work(), success);
      // A success removes the item; a change made elsewhere brings the list again (NFR3.16).
      if (outcome.ok || outcome.changed) router.refresh();
      return outcome;
    } catch {
      return { ok: false, message: APP_MESSAGES.unexpected };
    }
  }

  function revisionOf(item: PendingExpenseItem): number {
    const ownership = byId.get(item.transactionId)?.ownership;
    return ownership?.kind === "member" ? ownership.confirmationRevision : 0;
  }

  const key = (item: PendingExpenseItem) => ({
    organizerId: item.organizerId,
    transactionId: item.transactionId,
  });

  return (
    <>
      <PanelLink />
      <header className="flex items-center justify-between gap-4 pt-2">
        <h1 ref={titleRef} tabIndex={-1} className="type-title outline-none">
          Pendências
        </h1>
        <ThemeToggle />
      </header>
      <main className="pt-4">
        <PendingList
          toConfirm={data.toConfirm.map(pendingItemOf)}
          refused={data.refused.map(pendingItemOf)}
          waiting={data.waiting}
          cardInvites={data.cardInvites}
          onAnswerCardInvite={(invite, answer) =>
            run(
              () => answerCardInviteAction({ cardId: invite.cardId, answer }),
              answer === "accept" ? CARD_TOASTS.accepted : CARD_TOASTS.refused,
            )
          }
          truncated={{
            toConfirm: data.toConfirm.length >= PENDING_LIMIT,
            refused: data.refused.length >= PENDING_LIMIT,
          }}
          onConfirm={(item) =>
            run(
              () => confirmAction({ ...key(item), revision: revisionOf(item) }),
              LEDGER_TOASTS.confirmed,
            )
          }
          onRefuse={(item) =>
            run(
              () => refuseAction({ ...key(item), revision: revisionOf(item) }),
              LEDGER_TOASTS.refused,
            )
          }
          onResolveRefused={(item, decision) =>
            run(
              () =>
                decideRefusedAction({
                  ...key(item),
                  decision,
                  scope: item.recurring ? "only" : undefined,
                }),
              LEDGER_TOASTS.saved,
            )
          }
          onDelete={(item) =>
            item.installment
              ? run(() => deletePurchaseAction(key(item)), LEDGER_TOASTS.purchaseDeleted)
              : run(
                  () => deleteAction({ ...key(item), scope: item.recurring ? "only" : undefined }),
                  LEDGER_TOASTS.deleted,
                )
          }
          onOpenSplit={async (organizerId) => {
            try {
              const result = await switchAction({ organizerId });
              if (!result.ok) {
                return result.correlationId
                  ? `${result.message} Código: ${result.correlationId}`
                  : result.message;
              }
              router.push("/divisao");
              return null;
            } catch {
              return APP_MESSAGES.unexpected;
            }
          }}
          incomeHref="/perfil/rendimentos"
          panelHref="/painel"
          focusTitle={() => titleRef.current?.focus()}
        />
      </main>
    </>
  );
}
