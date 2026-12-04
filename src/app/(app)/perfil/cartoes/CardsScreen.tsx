"use client";

// The person's cards (T9, F6): the active ones with "fecha dia N" and their actions, the archived
// ones in a collapsed section with "Restaurar", and "Cadastrar cartão" (BR16.1–BR16.3). Only she
// sees this screen (BR16.2). The card dialog keeps what was typed until it saves (NFR9.20).
import { ChevronDown, ChevronLeft, Plus } from "lucide-react";
import Link from "next/link";
import { Collapsible } from "radix-ui";
import { useCallback, useRef, useState } from "react";
import type { CardItem } from "@/account/application/manage-cards";
import { Button } from "@/ui-kit/Button/Button";
import { CardDialog, type CardDraft } from "@/ui-kit/CardDialog/CardDialog";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, CARD_TOASTS } from "../../messages";

type Answer = Promise<ActionResult<CardItem>>;

export interface CardsScreenProps {
  cards: CardItem[];
  createAction: (input: CardDraft) => Answer;
  updateAction: (input: CardDraft & { cardId: string }) => Answer;
  archiveAction: (input: { cardId: string }) => Answer;
  restoreAction: (input: { cardId: string }) => Answer;
}

type Editing = { type: "create" } | { type: "update"; card: CardItem };

const ROW = "flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0";

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

export function CardsScreen(props: CardsScreenProps) {
  const [cards, setCards] = useState(props.cards);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const replace = (changed: CardItem) =>
    setCards((current) => current.map((c) => (c.cardId === changed.cardId ? changed : c)));

  async function setArchived(card: CardItem, archived: boolean) {
    if (busyId) return;
    setBusyId(card.cardId);
    setError(null);
    try {
      const action = archived ? props.archiveAction : props.restoreAction;
      const result = await action({ cardId: card.cardId });
      if (!result.ok) {
        setError(messageOf(result));
        return;
      }
      replace(result.value);
      setToast(archived ? CARD_TOASTS.archived : CARD_TOASTS.restored);
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setBusyId(null);
    }
  }

  const active = cards.filter((c) => !c.archived);
  const archived = cards.filter((c) => c.archived);

  return (
    <>
      <header className="pt-6">
        <Link
          href="/perfil"
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Perfil
        </Link>
        <h1 className="pt-4 font-display text-[40px] leading-[46px] font-semibold tracking-tight">
          Cartões
        </h1>
      </header>

      <main className="flex flex-col gap-6 pt-8">
        {error ? (
          <p
            role="alert"
            data-testid="cards-error"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        {active.length === 0 ? (
          <p className="text-[15px] text-muted-foreground" data-testid="cards-empty">
            Cadastre seus cartões para parcelar compras no mês certo da fatura.
          </p>
        ) : (
          <ul className="rounded-lg bg-card px-4" data-testid="cards-list">
            {active.map((card) => (
              <li key={card.cardId} className={ROW} data-testid={`card-row-${card.name}`}>
                <span className="min-w-0 flex-1 text-[15px] break-words">{card.name}</span>
                <span className="text-[13px] text-muted-foreground">
                  fecha dia {card.closingDay}
                </span>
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
                  aria-label={`Arquivar ${card.name}`}
                  aria-disabled={busyId === card.cardId}
                  data-testid={`card-archive-${card.name}`}
                  onClick={() => void setArchived(card, true)}
                >
                  Arquivar
                </Button>
              </li>
            ))}
          </ul>
        )}

        {archived.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Trigger
              data-testid="cards-archived"
              className="group flex min-h-10 w-full items-center justify-between rounded-md px-1 text-sm font-medium text-muted-foreground hover:bg-accent"
            >
              Arquivados ({archived.length})
              <ChevronDown
                aria-hidden="true"
                className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
              />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <ul className="rounded-lg bg-card px-4">
                {archived.map((card) => (
                  <li key={card.cardId} className={ROW}>
                    <span className="min-w-0 flex-1 text-[15px] break-words text-muted-foreground">
                      {card.name}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Restaurar ${card.name}`}
                      aria-disabled={busyId === card.cardId}
                      data-testid={`card-restore-${card.name}`}
                      onClick={() => void setArchived(card, false)}
                    >
                      Restaurar
                    </Button>
                  </li>
                ))}
              </ul>
            </Collapsible.Content>
          </Collapsible.Root>
        ) : null}

        <Button
          block
          data-testid="new-card-button"
          onClick={(event) => {
            openerRef.current = event.currentTarget;
            setEditing({ type: "create" });
          }}
        >
          <Plus aria-hidden="true" />
          Cadastrar cartão
        </Button>
      </main>

      {editing ? (
        <CardDialog<CardItem>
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
            return result.ok
              ? result
              : { ok: false, message: result.message, correlationId: result.correlationId };
          }}
          onSaved={(saved) => {
            if (editing.type === "create") {
              setCards((current) => [...current, saved]);
              setToast(CARD_TOASTS.created);
            } else {
              replace(saved);
              setToast(CARD_TOASTS.updated);
            }
          }}
          onClose={() => setEditing(null)}
          returnFocus={() => openerRef.current?.focus()}
        />
      ) : null}
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
