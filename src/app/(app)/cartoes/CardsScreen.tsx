"use client";

// R10, /cartoes (intent 261206, U5: F1 to F6; BR1.1 to BR2.6). The invitations she received on
// top, with [Aceitar] and [Recusar]; her cards with "(seu)" and the share, the cards shared with
// her with "(de [nome])", each with the invoice of the current month and its situation; the
// archived ones collapsed with [Restaurar]; and "Cadastrar cartão". The card dialog keeps what was
// typed until it saves (NFR9.20); the share dialog is R11. After a change the screen reads its
// cards again (router.refresh), so the totals and the shares are always the database's. Intent
// 261214, U4 (FR6.1, FR6.2, FR7.1): "Cadastrar cartão" is the one apricot action, and the action of
// the empty list, with the kitten asleep, while there is no card.
import { useRouter } from "next/navigation";
import { Collapsible } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CardInviteV1, CardV1, EligibleGuestV1 } from "@/cards/contracts/cards-port.v1";
import { Button } from "@/ui-kit/Button/Button";
import { CardDialog, type CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { CardList } from "@/ui-kit/CardList/CardList";
import { CardShareDialog } from "@/ui-kit/CardShareDialog/CardShareDialog";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { Icon } from "@/ui-kit/Icon/Icon";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, CARD_TOASTS } from "../messages";
import { ScreenHeader } from "../ScreenHeader";

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2). */
export const CARDS_EMPTY =
  "Que tal cadastrar um cartão? As compras vão para o mês certo da fatura.";

type Answer<T> = Promise<ActionResult<T>>;

export interface CardsScreenProps {
  cards: CardV1[];
  invites: CardInviteV1[];
  createAction: (input: CardDraft) => Answer<CardV1>;
  updateAction: (input: CardDraft & { cardId: string }) => Answer<CardV1>;
  archiveAction: (input: { cardId: string }) => Answer<void>;
  restoreAction: (input: { cardId: string }) => Answer<void>;
  answerAction: (input: { cardId: string; answer: "accept" | "refuse" }) => Answer<void>;
  loadGuestsAction: (input: { cardId: string }) => Answer<EligibleGuestV1[]>;
  inviteAction: (input: { cardId: string; guestPersonId: string }) => Answer<void>;
  cancelAction: (input: { cardId: string }) => Answer<void>;
  endAction: (input: { cardId: string }) => Answer<unknown>;
}

type Editing = { type: "create" } | { type: "update"; card: CardV1 };

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

function failure(result: { ok: false; message: string; correlationId?: string }) {
  return { ok: false as const, message: result.message, correlationId: result.correlationId };
}

export function CardsScreen(props: CardsScreenProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [sharing, setSharing] = useState<CardV1 | null>(null);
  const [leaving, setLeaving] = useState<CardV1 | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const newCardRef = useRef<HTMLButtonElement>(null);
  const firstCardRef = useRef(false);
  const dismissToast = useCallback(() => setToast(null), []);

  const done = useCallback(
    (message: string) => {
      setToast(message);
      router.refresh();
    },
    [router],
  );

  async function run(cardId: string, work: () => Answer<unknown>, message: string) {
    if (busyId) return;
    setBusyId(cardId);
    setError(null);
    try {
      const result = await work();
      if (!result.ok) {
        setError(messageOf(result));
        return;
      }
      done(message);
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setBusyId(null);
    }
  }

  const active = props.cards.filter((c) => !c.archived);
  const archived = props.cards.filter((c) => c.archived && c.role === "owner");
  const empty = active.length === 0;

  // The first card moves "Cadastrar cartão" from the empty list to under the cards: the focus
  // that was on it follows.
  useEffect(() => {
    if (empty || !firstCardRef.current) return;
    firstCardRef.current = false;
    if (document.activeElement === document.body) newCardRef.current?.focus();
  }, [empty]);

  const newCard = (
    <Button
      ref={newCardRef}
      variant="accent"
      size="lg"
      block={!empty}
      data-testid="new-card-button"
      onClick={(event) => {
        openerRef.current = event.currentTarget;
        setEditing({ type: "create" });
      }}
    >
      <Icon name="plus" />
      Cadastrar cartão
    </Button>
  );

  return (
    <>
      <ScreenHeader title="Cartões" />

      <main className="flex flex-col gap-6 pt-6">
        {error ? (
          <p
            role="alert"
            data-testid="cards-error"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        {props.invites.length > 0 ? (
          <section aria-labelledby="card-invites-title" className="flex flex-col gap-2">
            <h2 id="card-invites-title" className="type-section">
              Convites
            </h2>
            <ul className="rounded-card bg-card px-4" data-testid="card-invites">
              {props.invites.map((invite) => (
                <li
                  key={invite.cardId}
                  className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0"
                  data-testid={`card-invite-${invite.cardName}`}
                >
                  <p className="type-body">
                    {invite.ownerLabel} convidou você para o cartão {invite.cardName}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      aria-disabled={busyId === invite.cardId}
                      data-testid={`card-invite-accept-${invite.cardName}`}
                      onClick={() =>
                        void run(
                          invite.cardId,
                          () => props.answerAction({ cardId: invite.cardId, answer: "accept" }),
                          CARD_TOASTS.accepted,
                        )
                      }
                    >
                      Aceitar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-disabled={busyId === invite.cardId}
                      data-testid={`card-invite-refuse-${invite.cardName}`}
                      onClick={() =>
                        void run(
                          invite.cardId,
                          () => props.answerAction({ cardId: invite.cardId, answer: "refuse" }),
                          CARD_TOASTS.refused,
                        )
                      }
                    >
                      Recusar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {empty ? (
          <div data-testid="cards-empty">
            <EmptyState title={EMPTY_TITLE} action={newCard}>
              {CARDS_EMPTY}
            </EmptyState>
          </div>
        ) : (
          <CardList
            cards={active}
            testId="cards-list"
            actionsOf={(card) =>
              card.role === "owner" ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Alterar ${card.name}`}
                    data-testid={`card-edit-${card.name}`}
                    onClick={(event) => {
                      openerRef.current = event.currentTarget;
                      setEditing({ type: "update", card });
                    }}
                  >
                    Alterar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Compartilhar ${card.name}`}
                    data-testid={`card-share-open-${card.name}`}
                    onClick={(event) => {
                      openerRef.current = event.currentTarget;
                      setSharing(card);
                    }}
                  >
                    Compartilhar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Arquivar ${card.name}`}
                    aria-disabled={busyId === card.cardId}
                    data-testid={`card-archive-${card.name}`}
                    onClick={() =>
                      void run(
                        card.cardId,
                        () => props.archiveAction({ cardId: card.cardId }),
                        CARD_TOASTS.archived,
                      )
                    }
                  >
                    Arquivar
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Sair do cartão ${card.name}`}
                  data-testid={`card-leave-${card.name}`}
                  onClick={() => setLeaving(card)}
                >
                  Sair do cartão
                </Button>
              )
            }
          />
        )}

        {archived.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Trigger
              data-testid="cards-archived"
              className="group flex min-h-11 w-full items-center justify-between rounded-full px-4 type-label text-muted-foreground hover:bg-muted"
            >
              Arquivados ({archived.length})
              <Icon
                name="expand"
                className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
              />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <ul className="mt-2 rounded-card bg-card px-4">
                {archived.map((card) => (
                  <li
                    key={card.cardId}
                    className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 type-body break-words text-muted-foreground">
                      {card.name}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Restaurar ${card.name}`}
                      aria-disabled={busyId === card.cardId}
                      data-testid={`card-restore-${card.name}`}
                      onClick={() =>
                        void run(
                          card.cardId,
                          () => props.restoreAction({ cardId: card.cardId }),
                          CARD_TOASTS.restored,
                        )
                      }
                    >
                      Restaurar
                    </Button>
                  </li>
                ))}
              </ul>
            </Collapsible.Content>
          </Collapsible.Root>
        ) : null}

        {empty ? null : newCard}
      </main>

      {editing ? (
        <CardDialog<CardV1>
          title={editing.type === "create" ? "Novo cartão" : "Alterar cartão"}
          initial={
            editing.type === "update"
              ? { name: editing.card.name, closingDay: editing.card.closingDay }
              : undefined
          }
          save={async (draft) => {
            const result =
              editing.type === "create"
                ? await props.createAction(draft)
                : await props.updateAction({ ...draft, cardId: editing.card.cardId });
            return result.ok ? result : failure(result);
          }}
          onSaved={() => {
            firstCardRef.current = editing.type === "create" && empty;
            done(editing.type === "create" ? CARD_TOASTS.created : CARD_TOASTS.updated);
          }}
          onClose={() => setEditing(null)}
          returnFocus={() => openerRef.current?.focus()}
        />
      ) : null}

      {sharing ? (
        <CardShareDialog
          card={sharing}
          loadGuests={async (cardId) => {
            const result = await props.loadGuestsAction({ cardId });
            return result.ok ? result : failure(result);
          }}
          invite={async (cardId, guestPersonId) => {
            const result = await props.inviteAction({ cardId, guestPersonId });
            return result.ok ? result : failure(result);
          }}
          cancel={async (cardId) => {
            const result = await props.cancelAction({ cardId });
            return result.ok ? result : failure(result);
          }}
          end={async (cardId) => {
            const result = await props.endAction({ cardId });
            return result.ok ? result : failure(result);
          }}
          onChanged={done}
          onClose={() => setSharing(null)}
          returnFocus={() => openerRef.current?.focus()}
        />
      ) : null}

      <ConfirmDialog
        open={leaving !== null}
        title="Sair do cartão?"
        impact="Você deixa de usar o cartão. As compras já lançadas continuam na fatura."
        confirmLabel="Sair do cartão"
        testId="card-leave-confirm"
        onConfirm={async () => {
          if (!leaving) return null;
          try {
            const result = await props.endAction({ cardId: leaving.cardId });
            if (!result.ok) return messageOf(result);
            done(CARD_TOASTS.left);
            return null;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setLeaving(null)}
      />
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
