"use client";

// PendingList (intent 261206, U4; interaction-spec "PendingList", R7, F8, BR6.1 to BR6.4, BR6.6):
// the sections "Para confirmar", "Recusados" and "Divisão esperando", only the ones with items
// (card invitations come in slice 2). Each section is a section with an h2 and each item an
// article with an h3 (the description); every pending item says in text what it waits for, never
// only by color (BR6.4). [Recusar] and [Apagar] ask first in a ConfirmDialog. While an action
// runs the item's buttons are disabled and say "Salvando…"; when it is done the item leaves and
// the result is announced in an aria-live region ("Gasto confirmado."), and the focus goes to the
// next item or, with none left, to the page's h1; a failure keeps the item with "Não deu certo."
// and [Tentar de novo]. Without items: "Nada esperando por você." with [Voltar ao painel]. Intent
// 261214, U4 (FR6.1, FR6.2, FR7.1): the empty list brings the kitten asleep; each item is a card,
// and, as every item has its own actions, none of them is apricot.
import Link from "next/link";
import { type ReactNode, useRef, useState } from "react";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button, buttonVariants } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { monthWord } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";

export interface PendingExpenseItem {
  transactionId: string;
  organizerId: string;
  organizerName: string | null;
  description: string | null;
  categoryName: string | null;
  amountCents: number;
  /** "YYYY-MM-DD". */
  occurredOn: string;
  authorLabel: string | null;
  ownerLabel: string | null;
  installment: { number: number; count: number } | null;
  recurring: boolean;
}

export interface WaitingItem {
  organizerId: string;
  organizerName: string | null;
  months: string[];
  /** What is missing from her (BR6.3). */
  missing: ("income" | "consent")[];
}

export type PendingOutcome =
  | { ok: true; message: string }
  /** `changed`: the expense changed meanwhile (CONFLICT); the list is read again. */
  | { ok: false; message: string; changed?: boolean };

export type RefusedDecision = "author" | "split";

export interface PendingListProps {
  toConfirm: readonly PendingExpenseItem[];
  refused: readonly PendingExpenseItem[];
  waiting: readonly WaitingItem[];
  /** BR6.6: a list that reached 100 shows "Mostrando os 100 mais recentes". */
  truncated?: { toConfirm: boolean; refused: boolean };
  onConfirm: (item: PendingExpenseItem) => Promise<PendingOutcome>;
  onRefuse: (item: PendingExpenseItem) => Promise<PendingOutcome>;
  onResolveRefused: (
    item: PendingExpenseItem,
    decision: RefusedDecision,
  ) => Promise<PendingOutcome>;
  onDelete: (item: PendingExpenseItem) => Promise<PendingOutcome>;
  /** BR6.3: opens the Divisão of the organizer; resolves with a message when it could not. */
  onOpenSplit: (organizerId: string) => Promise<string | null>;
  incomeHref?: string;
  panelHref?: string;
  /** Where the focus goes when the last item leaves. */
  focusTitle?: () => void;
  /** Intent 261206, U5 (F5, BR2.3): the card invitations she received. */
  cardInvites?: readonly CardInviteItem[];
  onAnswerCardInvite?: (
    invite: CardInviteItem,
    answer: "accept" | "refuse",
  ) => Promise<PendingOutcome>;
}

/** Intent 261206, U5: an invitation, with only what she already sees elsewhere (NFR2.29). */
export interface CardInviteItem {
  cardId: string;
  cardName: string;
  ownerLabel: string;
}

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2). */
export const PENDING_EMPTY =
  "Nada esperando por você. O que precisar da sua resposta aparece aqui.";
export const PENDING_FAILED = "Não deu certo.";
export const SHOWING_LATEST = "Mostrando os 100 mais recentes";

/** "11/12" for "2026-12-11". */
function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** The amount of an item: "3 parcelas de R$ 200,00" for a purchase (BR6.1). */
export function pendingAmount(item: Pick<PendingExpenseItem, "amountCents" | "installment">) {
  return item.installment
    ? `${item.installment.count} parcelas de ${formatBRL(item.amountCents)}`
    : formatBRL(item.amountCents);
}

/** "novembro e dezembro", "outubro, novembro e dezembro". */
export function monthsText(months: readonly string[]): string {
  const words = months.map(monthWord);
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} e ${words.at(-1)}`;
}

/** BR6.3: "Casa: falta a sua renda em novembro e dezembro". */
export function waitingText(item: WaitingItem): string {
  const income = item.missing.includes("income");
  const consent = item.missing.includes("consent");
  const what =
    income && consent
      ? "a sua renda e o seu consentimento"
      : income
        ? "a sua renda"
        : "o seu consentimento";
  return `${item.organizerName ?? "Organizador"}: falta ${what} em ${monthsText(item.months)}`;
}

function titleOf(item: PendingExpenseItem): string {
  return item.description || item.categoryName || "Gasto";
}

type Asking =
  | { kind: "refuse"; item: PendingExpenseItem }
  | { kind: "delete"; item: PendingExpenseItem }
  | null;

export function PendingList(props: PendingListProps) {
  const { toConfirm, refused, waiting } = props;
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Readonly<Record<string, string>>>({});
  const [announce, setAnnounce] = useState("");
  const [asking, setAsking] = useState<Asking>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  /** The last action of each item that failed, for [Tentar de novo]. */
  const [retries, setRetries] = useState<Readonly<Record<string, () => Promise<PendingOutcome>>>>(
    {},
  );
  const keepRetry = (id: string, work: (() => Promise<PendingOutcome>) | null) =>
    setRetries((current) => {
      const next = { ...current };
      if (work) next[id] = work;
      else delete next[id];
      return next;
    });

  const visibleConfirm = toConfirm.filter((i) => !gone.has(i.transactionId));
  const visibleRefused = refused.filter((i) => !gone.has(i.transactionId));
  const visibleInvites = (props.cardInvites ?? []).filter((i) => !gone.has(i.cardId));
  const empty =
    visibleConfirm.length === 0 &&
    visibleRefused.length === 0 &&
    waiting.length === 0 &&
    visibleInvites.length === 0;

  /** Intent 261206, U5: the answer of an invitation; a success removes it. */
  async function answerInvite(invite: CardInviteItem, answer: "accept" | "refuse") {
    if (!props.onAnswerCardInvite) return;
    setBusy(invite.cardId);
    setFailed((current) => ({ ...current, [invite.cardId]: "" }));
    try {
      const outcome = await props.onAnswerCardInvite(invite, answer);
      setAnnounce(outcome.message);
      if (outcome.ok) setGone((current) => new Set([...current, invite.cardId]));
      else setFailed((current) => ({ ...current, [invite.cardId]: outcome.message }));
    } catch {
      setFailed((current) => ({ ...current, [invite.cardId]: PENDING_FAILED }));
    } finally {
      setBusy(null);
    }
  }

  function focusAfter(transactionId: string) {
    const articles = [...(listRef.current?.querySelectorAll<HTMLElement>("article") ?? [])];
    const index = articles.findIndex((a) => a.dataset.itemId === transactionId);
    const next = articles.slice(index + 1).find((a) => a.dataset.itemId !== transactionId);
    const before = articles.slice(0, Math.max(index, 0)).reverse()[0];
    const target = (next ?? before)?.querySelector<HTMLElement>("h3");
    if (target) target.focus();
    else props.focusTitle?.();
  }

  /** Runs one action of an item; resolves with the message to show inside a dialog, if any. */
  async function act(
    item: PendingExpenseItem,
    work: () => Promise<PendingOutcome>,
  ): Promise<string | null> {
    setBusy(item.transactionId);
    setFailed((current) => ({ ...current, [item.transactionId]: "" }));
    try {
      const outcome = await work();
      if (outcome.ok) {
        keepRetry(item.transactionId, null);
        setAnnounce(outcome.message);
        focusAfter(item.transactionId);
        setGone((current) => new Set([...current, item.transactionId]));
        return null;
      }
      setAnnounce(outcome.message);
      if (!outcome.changed) {
        keepRetry(item.transactionId, work);
        setFailed((current) => ({ ...current, [item.transactionId]: outcome.message }));
      }
      return outcome.message;
    } catch {
      keepRetry(item.transactionId, work);
      setFailed((current) => ({ ...current, [item.transactionId]: PENDING_FAILED }));
      return PENDING_FAILED;
    } finally {
      setBusy(null);
    }
  }

  if (empty) {
    return (
      <div className="pt-4" data-testid="pending-empty">
        <EmptyState
          title={EMPTY_TITLE}
          action={
            <Link
              href={props.panelHref ?? "/painel"}
              data-testid="pending-back-to-panel"
              className={buttonVariants({ variant: "accent", size: "lg" })}
            >
              Voltar ao painel
            </Link>
          }
        >
          {PENDING_EMPTY}
        </EmptyState>
        <p role="status" aria-live="polite" className="sr-only" data-testid="pending-announce">
          {announce}
        </p>
      </div>
    );
  }

  const itemActions = (item: PendingExpenseItem, children: ReactNode) => {
    const acting = busy === item.transactionId;
    const problem = failed[item.transactionId];
    return (
      <>
        <div className="flex flex-wrap gap-2 pt-3">
          {acting ? (
            <p className="text-sm text-muted-foreground" data-testid="pending-acting">
              Salvando…
            </p>
          ) : (
            children
          )}
        </div>
        {problem ? (
          <div role="alert" className="flex items-center gap-3 pt-2" data-testid="pending-failed">
            <p className="text-sm font-medium text-destructive">{problem}</p>
            {retries[item.transactionId] && !acting ? (
              <Button
                size="sm"
                variant="ghost"
                data-testid="pending-retry"
                onClick={() => {
                  const again = retries[item.transactionId];
                  if (again) void act(item, again);
                }}
              >
                Tentar de novo
              </Button>
            ) : null}
          </div>
        ) : null}
      </>
    );
  };

  return (
    <div ref={listRef} className="flex flex-col gap-8 pt-6" data-testid="pending-list">
      <p role="status" aria-live="polite" className="sr-only" data-testid="pending-announce">
        {announce}
      </p>

      {visibleInvites.length > 0 ? (
        <section aria-labelledby="pending-card-invites" data-testid="pending-section-card-invites">
          <h2 id="pending-card-invites" className="pb-2 type-section">
            Convites para cartões
          </h2>
          <div className="flex flex-col gap-3">
            {visibleInvites.map((invite) => (
              <article
                key={invite.cardId}
                data-item-id={invite.cardId}
                data-testid="pending-card-invite"
                className="rounded-card bg-card p-4"
              >
                <h3 className="text-base font-bold">
                  {invite.ownerLabel} convidou você para o cartão {invite.cardName}
                </h3>
                <div className="flex flex-wrap gap-2 pt-3">
                  {busy === invite.cardId ? (
                    <p className="text-sm text-muted-foreground" data-testid="pending-acting">
                      Salvando…
                    </p>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        data-testid="pending-card-invite-accept"
                        onClick={() => void answerInvite(invite, "accept")}
                      >
                        Aceitar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        data-testid="pending-card-invite-refuse"
                        onClick={() => void answerInvite(invite, "refuse")}
                      >
                        Recusar
                      </Button>
                    </>
                  )}
                </div>
                {failed[invite.cardId] ? (
                  <p role="alert" className="pt-2 text-sm font-medium text-destructive">
                    {failed[invite.cardId]}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {visibleConfirm.length > 0 ? (
        <section aria-labelledby="pending-confirm" data-testid="pending-section-confirm">
          <h2 id="pending-confirm" className="pb-2 type-section">
            Para confirmar
          </h2>
          {props.truncated?.toConfirm ? (
            <p className="pb-2 type-caption text-muted-foreground">{SHOWING_LATEST}</p>
          ) : null}
          <div className="flex flex-col gap-3">
            {visibleConfirm.map((item) => (
              <article
                key={item.transactionId}
                data-item-id={item.transactionId}
                data-testid="pending-confirm-item"
                className="rounded-card bg-card p-4"
              >
                <ItemHeader item={item} />
                <p className="pt-1 text-sm text-muted-foreground">
                  lançado por {item.authorLabel ?? "outro membro"} em {dayMonth(item.occurredOn)},
                  só seu, aguardando sua confirmação
                </p>
                {itemActions(
                  item,
                  <>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={`Confirmar ${titleOf(item)}`}
                      data-testid="pending-confirm"
                      onClick={() => void act(item, () => props.onConfirm(item))}
                    >
                      Confirmar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      aria-label={`Recusar ${titleOf(item)}`}
                      data-testid="pending-refuse"
                      onClick={(event) => {
                        openerRef.current = event.currentTarget;
                        setAsking({ kind: "refuse", item });
                      }}
                    >
                      Recusar
                    </Button>
                  </>,
                )}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {visibleRefused.length > 0 ? (
        <section aria-labelledby="pending-refused" data-testid="pending-section-refused">
          <h2 id="pending-refused" className="pb-2 type-section">
            Recusados
          </h2>
          {props.truncated?.refused ? (
            <p className="pb-2 type-caption text-muted-foreground">{SHOWING_LATEST}</p>
          ) : null}
          <div className="flex flex-col gap-3">
            {visibleRefused.map((item) => (
              <article
                key={item.transactionId}
                data-item-id={item.transactionId}
                data-testid="pending-refused-item"
                className="rounded-card bg-card p-4"
              >
                <ItemHeader item={item} />
                <p className="pt-1 text-sm text-muted-foreground">
                  recusado por {item.ownerLabel ?? "ex-membro"}, lançado por você em{" "}
                  {dayMonth(item.occurredOn)}
                </p>
                {itemActions(
                  item,
                  <>
                    <Button
                      size="sm"
                      disabled={busy !== null}
                      aria-label={`Fica só minha: ${titleOf(item)}`}
                      data-testid="pending-keep-mine"
                      onClick={() => void act(item, () => props.onResolveRefused(item, "author"))}
                    >
                      Fica só minha
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      aria-label={`Dividir ${titleOf(item)}`}
                      data-testid="pending-split"
                      onClick={() => void act(item, () => props.onResolveRefused(item, "split"))}
                    >
                      Dividir
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy !== null}
                      aria-label={`Apagar ${titleOf(item)}`}
                      data-testid="pending-delete"
                      onClick={(event) => {
                        openerRef.current = event.currentTarget;
                        setAsking({ kind: "delete", item });
                      }}
                    >
                      Apagar
                    </Button>
                  </>,
                )}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {waiting.length > 0 ? (
        <WaitingSection
          waiting={waiting}
          onOpenSplit={props.onOpenSplit}
          incomeHref={props.incomeHref ?? "/perfil/rendimentos"}
        />
      ) : null}

      <ConfirmDialog
        open={asking?.kind === "refuse"}
        title="Recusar este gasto?"
        impact={`${asking?.item.authorLabel ?? "Quem lançou"} vai escolher o que fazer com ele.`}
        confirmLabel="Recusar"
        loadingLabel="Recusando…"
        testId="pending-refuse-dialog"
        onConfirm={async () => {
          if (asking?.kind !== "refuse") return null;
          const item = asking.item;
          return act(item, () => props.onRefuse(item));
        }}
        onClose={() => setAsking(null)}
        returnFocus={() => openerRef.current?.isConnected && openerRef.current.focus()}
      />
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title="Apagar este gasto?"
        impact={
          asking?.item.installment
            ? `As ${asking.item.installment.count} parcelas somem de todos os meses. Esta ação não pode ser desfeita.`
            : "Esta ação não pode ser desfeita."
        }
        confirmLabel="Apagar"
        loadingLabel="Apagando…"
        testId="pending-delete-dialog"
        onConfirm={async () => {
          if (asking?.kind !== "delete") return null;
          const item = asking.item;
          return act(item, () => props.onDelete(item));
        }}
        onClose={() => setAsking(null)}
        returnFocus={() => openerRef.current?.isConnected && openerRef.current.focus()}
      />
    </div>
  );
}

function ItemHeader({ item }: { item: PendingExpenseItem }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="min-w-0">
        <h3 tabIndex={-1} className="truncate text-base font-bold outline-none">
          {titleOf(item)}
        </h3>
        <p className="type-caption text-muted-foreground" data-testid="pending-organizer">
          {item.organizerName ?? "Organizador"}
        </p>
      </div>
      <span
        className="shrink-0 text-base font-bold whitespace-nowrap tabular-nums"
        data-testid="pending-amount"
      >
        {pendingAmount(item)}
      </span>
    </div>
  );
}

function WaitingSection({
  waiting,
  onOpenSplit,
  incomeHref,
}: {
  waiting: readonly WaitingItem[];
  onOpenSplit: (organizerId: string) => Promise<string | null>;
  incomeHref: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(organizerId: string) {
    setBusy(organizerId);
    setError(null);
    try {
      const problem = await onOpenSplit(organizerId);
      if (problem) setError(problem);
    } catch {
      setError(PENDING_FAILED);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="pending-waiting" data-testid="pending-section-waiting">
      <h2 id="pending-waiting" className="pb-2 type-section">
        Divisão esperando
      </h2>
      <div className="flex flex-col gap-3">
        {waiting.map((item) => (
          <article
            key={item.organizerId}
            data-testid="pending-waiting-item"
            className="rounded-card bg-card p-4"
          >
            <h3 className="text-base font-bold">{waitingText(item)}</h3>
            <div className="flex flex-wrap gap-2 pt-3">
              {item.missing.includes("income") ? (
                <Link
                  href={incomeHref}
                  data-testid="pending-open-income"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Informar renda
                </Link>
              ) : null}
              {item.missing.includes("consent") ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  data-testid="pending-open-split"
                  onClick={() => void open(item.organizerId)}
                >
                  {busy === item.organizerId ? "Abrindo…" : "Abrir a Divisão"}
                </Button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      {error ? (
        <p role="alert" className="pt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
