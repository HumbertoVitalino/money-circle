"use client";

// R13, /investimentos (intent 261206, U6: F1 to F7; BR1.1 to BR1.10, BR2.3). On top, the total in
// the boxes, the balance of the month and the total wealth (saldo + caixinhas); then the boxes not
// archived, by name, each with [Aplicar], [Resgatar], [Atualizar valor], [Histórico],
// [Renomear] and [Arquivar] (only at zero, BR1.8); the archived ones collapsed, read only, with
// [Restaurar]; and [+ Nova caixinha]. Without a starting wealth, the boxes can be created and
// updated, but investing and redeeming wait for it (NFR3.49). The history of a box comes 50 at a
// time with "Ver mais" (NFR1.64), and a movement is deleted after a confirmation that tells its
// effect (F6). After a change the screen reads its data again (router.refresh), so the values are
// always the database's. A read that failed shows its own warning with [Tentar de novo] (F1.6).
// Intent 261214, U4 (FR6.1, FR6.2, FR7.1): "Nova caixinha" is the one apricot action, and the action
// of the empty list, with the kitten asleep, while there is no box.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Collapsible } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  SavingsBoxV1,
  SavingsMovementPageV1,
  SavingsMovementV1,
} from "@/savings/contracts/savings-port.v1";
import { deletionEffect } from "@/savings/domain/movement";
import { splitByArchive } from "@/savings/domain/savings-box";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button, INLINE_LINK } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { Icon } from "@/ui-kit/Icon/Icon";
import { monthWord, signedAmount } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { EMPTY_TITLE, EmptyState, ErrorState } from "@/ui-kit/States/States";
import { useMovedActionFocus } from "@/ui-kit/States/use-moved-action-focus";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { SavingsScreenData } from "@/app/_server/savings-use-cases";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, deleteMovementEffect, SAVINGS_TEXTS, SAVINGS_TOASTS } from "../messages";
import { BackLink } from "../PanelLink";
import { ScreenHeader } from "../ScreenHeader";
import { BoxDialog, type DialogAnswer, MovementDialog, UpdateValueDialog } from "./SavingsDialogs";

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2). */
export const SAVINGS_EMPTY = "Que tal criar uma caixinha para separar o que você guarda?";

type Answer<T> = Promise<ActionResult<T>>;
type Movement = { boxId: string; amount: string; occurredOn: string; idempotencyKey: string };

export interface SavingsScreenProps {
  data: SavingsScreenData;
  createAction: (input: { name: string; initialValue?: string }) => Answer<SavingsBoxV1>;
  renameAction: (input: { boxId: string; name: string }) => Answer<void>;
  updateValueAction: (input: { boxId: string; value: string }) => Answer<void>;
  archiveAction: (input: { boxId: string }) => Answer<void>;
  restoreAction: (input: { boxId: string }) => Answer<void>;
  investAction: (input: Movement) => Answer<void>;
  redeemAction: (input: Movement) => Answer<void>;
  deleteMovementAction: (input: { boxId: string; movementId: string }) => Answer<void>;
  loadMovementsAction: (input: {
    boxId: string;
    cursor?: string | null;
  }) => Answer<SavingsMovementPageV1>;
  /** Injected by the tests. */
  newKey?: () => string;
}

type Open =
  | { type: "create" }
  | { type: "rename"; box: SavingsBoxV1 }
  | { type: "invest" | "redeem"; box: SavingsBoxV1 }
  | { type: "value"; box: SavingsBoxV1 };

/** A line of the summary: the amount goes under its label when the two do not fit. */
const TOP_LINE = "flex flex-wrap items-baseline justify-between gap-x-3 text-base";

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

function dialogAnswer(result: ActionResult<unknown>): DialogAnswer {
  return result.ok
    ? { ok: true }
    : { ok: false, message: result.message, correlationId: result.correlationId };
}

/** "2026-12-05" → "05/12/2026". */
function dateText(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

function countText(count: number): string {
  return count === 1 ? "1 caixinha" : `${count} caixinhas`;
}

export function SavingsScreen(props: SavingsScreenProps) {
  const router = useRouter();
  const { list, top, today } = props.data;
  const [open, setOpen] = useState<Open | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [historyOf, setHistoryOf] = useState<string | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const openerRef = useRef<HTMLElement | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const done = useCallback(
    (message: string) => {
      setToast(message);
      setHistoryVersion((version) => version + 1);
      router.refresh();
    },
    [router],
  );

  async function run(boxId: string, work: () => Answer<unknown>, message: string) {
    if (busyId) return;
    setBusyId(boxId);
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

  /** Opens a dialog from a button, keeping the button to give the focus back when it closes. */
  function openFrom(event: { currentTarget: HTMLElement }, next: Open) {
    openerRef.current = event.currentTarget;
    setOpen(next);
  }

  const balance = top.ok && top.value.state === "balance" ? top.value : null;
  const { active, archived } = list.ok
    ? splitByArchive(list.value.boxes)
    : { active: [], archived: [] };
  const empty = active.length === 0;
  const newBoxRef = useMovedActionFocus(empty);

  /** The button that opened the dialog, or "Nova caixinha" when that one left meanwhile. */
  function returnFocus() {
    const opener = openerRef.current?.isConnected ? openerRef.current : newBoxRef.current;
    opener?.focus();
  }

  const newBox = (
    <Button
      ref={newBoxRef}
      variant="accent"
      size="lg"
      block={!empty}
      data-testid="savings-new"
      onClick={(event) => openFrom(event, { type: "create" })}
    >
      <Icon name="plus" />
      Nova caixinha
    </Button>
  );

  return (
    <>
      <BackLink href="/painel" label="Voltar ao painel" testId="back-link" />
      <ScreenHeader title="Investimentos" underBackLink />

      <main className="flex flex-col gap-6 pt-6">
        <section
          aria-label="Resumo"
          data-testid="savings-top"
          className="flex flex-col gap-2 rounded-card bg-card p-4"
        >
          {list.ok ? (
            <p className={TOP_LINE}>
              <span>Nas caixinhas</span>
              <span
                data-testid="savings-total"
                className="font-bold whitespace-nowrap tabular-nums"
              >
                {formatBRL(list.value.totalCents)}
              </span>
            </p>
          ) : null}
          {!top.ok ? (
            <p role="alert" className="type-body" data-testid="savings-top-error">
              Não foi possível carregar o saldo.{" "}
              <Button variant="link" size="sm" onClick={() => router.refresh()}>
                Tentar de novo
              </Button>
            </p>
          ) : balance ? (
            <>
              <p className={TOP_LINE}>
                <span>Saldo de {monthWord(balance.month)}</span>
                <span data-testid="savings-balance" className="whitespace-nowrap tabular-nums">
                  {signedAmount(balance.balanceCents)}
                </span>
              </p>
              <p className={`${TOP_LINE} border-t border-border pt-2 font-bold`}>
                <span>{SAVINGS_TEXTS.totalWealth}</span>
                <span data-testid="savings-total-wealth" className="whitespace-nowrap tabular-nums">
                  {signedAmount(balance.totalWealthCents)}
                </span>
              </p>
            </>
          ) : (
            <p className="type-body text-muted-foreground" data-testid="savings-no-wealth">
              {SAVINGS_TEXTS.noWealth}{" "}
              <Link href="/perfil/rendimentos" className={INLINE_LINK}>
                Informar patrimônio
              </Link>
            </p>
          )}
        </section>

        {error ? (
          <p
            role="alert"
            data-testid="savings-error"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        {!list.ok ? (
          <ErrorState message={SAVINGS_TEXTS.blockError} onRetry={() => router.refresh()} />
        ) : empty ? (
          <div data-testid="savings-empty">
            <EmptyState title={EMPTY_TITLE} action={newBox}>
              {SAVINGS_EMPTY}
            </EmptyState>
          </div>
        ) : (
          <section aria-labelledby="savings-boxes-title" className="flex flex-col gap-2">
            <h2 id="savings-boxes-title" className="type-section">
              {countText(active.length)}
            </h2>
            <ul className="flex flex-col gap-3" data-testid="savings-list">
              {active.map((box) => (
                <li
                  key={box.boxId}
                  className="flex flex-col gap-3 rounded-card bg-card p-4"
                  data-testid={`savings-box-${box.name}`}
                >
                  <p className="flex items-baseline justify-between gap-3 text-base font-bold">
                    <span className="min-w-0 break-words">{box.name}</span>
                    <span
                      className="whitespace-nowrap tabular-nums"
                      data-testid={`savings-value-${box.name}`}
                    >
                      {formatBRL(box.currentValueCents)}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {balance ? (
                      <>
                        <Button
                          size="sm"
                          aria-label={`Aplicar em ${box.name}`}
                          data-testid={`savings-invest-${box.name}`}
                          onClick={(event) => openFrom(event, { type: "invest", box })}
                        >
                          Aplicar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Resgatar de ${box.name}`}
                          data-testid={`savings-redeem-${box.name}`}
                          onClick={(event) => openFrom(event, { type: "redeem", box })}
                        >
                          Resgatar
                        </Button>
                      </>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Atualizar valor de ${box.name}`}
                      data-testid={`savings-update-${box.name}`}
                      onClick={(event) => openFrom(event, { type: "value", box })}
                    >
                      Atualizar valor
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={historyOf === box.boxId}
                      aria-label={`Histórico de ${box.name}`}
                      data-testid={`savings-history-${box.name}`}
                      onClick={() => setHistoryOf(historyOf === box.boxId ? null : box.boxId)}
                    >
                      Histórico
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Renomear ${box.name}`}
                      data-testid={`savings-rename-${box.name}`}
                      onClick={(event) => openFrom(event, { type: "rename", box })}
                    >
                      Renomear
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Arquivar ${box.name}`}
                      aria-disabled={box.currentValueCents > 0 || busyId === box.boxId}
                      aria-describedby={
                        box.currentValueCents > 0 ? `savings-archive-hint-${box.boxId}` : undefined
                      }
                      data-testid={`savings-archive-${box.name}`}
                      onClick={() => {
                        if (box.currentValueCents > 0) return;
                        void run(
                          box.boxId,
                          () => props.archiveAction({ boxId: box.boxId }),
                          SAVINGS_TOASTS.archived,
                        );
                      }}
                    >
                      Arquivar
                    </Button>
                  </div>
                  {box.currentValueCents > 0 ? (
                    <p
                      id={`savings-archive-hint-${box.boxId}`}
                      className="type-caption text-muted-foreground"
                    >
                      {SAVINGS_TEXTS.archiveHint}
                    </p>
                  ) : null}
                  {historyOf === box.boxId ? (
                    <History
                      key={`${box.boxId}-${historyVersion}`}
                      box={box}
                      readOnly={false}
                      load={props.loadMovementsAction}
                      remove={props.deleteMovementAction}
                      onRemoved={() => done(SAVINGS_TOASTS.movementDeleted)}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {archived.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Trigger
              data-testid="savings-archived"
              className="group flex min-h-11 w-full items-center justify-between rounded-full px-4 type-label text-muted-foreground hover:bg-muted"
            >
              Arquivadas ({archived.length})
              <Icon
                name="expand"
                className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
              />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <ul className="mt-2 flex flex-col rounded-card bg-card px-4">
                {archived.map((box) => (
                  <li
                    key={box.boxId}
                    className="flex flex-col gap-2 border-b border-border py-2 last:border-b-0"
                  >
                    <div className="flex min-h-12 items-center gap-2">
                      <span className="min-w-0 flex-1 type-body break-words text-muted-foreground">
                        {box.name}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-expanded={historyOf === box.boxId}
                        aria-label={`Histórico de ${box.name}`}
                        onClick={() => setHistoryOf(historyOf === box.boxId ? null : box.boxId)}
                      >
                        Histórico
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Restaurar ${box.name}`}
                        aria-disabled={busyId === box.boxId}
                        data-testid={`savings-restore-${box.name}`}
                        onClick={() =>
                          void run(
                            box.boxId,
                            () => props.restoreAction({ boxId: box.boxId }),
                            SAVINGS_TOASTS.restored,
                          )
                        }
                      >
                        Restaurar
                      </Button>
                    </div>
                    {historyOf === box.boxId ? (
                      <History
                        key={`${box.boxId}-${historyVersion}`}
                        box={box}
                        readOnly
                        load={props.loadMovementsAction}
                        remove={props.deleteMovementAction}
                        onRemoved={() => done(SAVINGS_TOASTS.movementDeleted)}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </Collapsible.Content>
          </Collapsible.Root>
        ) : null}

        {list.ok && !empty ? newBox : null}
      </main>

      {open?.type === "create" || open?.type === "rename" ? (
        <BoxDialog
          initialName={open.type === "rename" ? open.box.name : undefined}
          save={async (input) =>
            dialogAnswer(
              open.type === "rename"
                ? await props.renameAction({ boxId: open.box.boxId, name: input.name })
                : await props.createAction(input),
            )
          }
          onSaved={() =>
            done(open.type === "create" ? SAVINGS_TOASTS.created : SAVINGS_TOASTS.renamed)
          }
          onClose={() => setOpen(null)}
          returnFocus={returnFocus}
        />
      ) : null}

      {(open?.type === "invest" || open?.type === "redeem") && balance ? (
        <MovementDialog
          kind={open.type}
          boxName={open.box.name}
          today={today}
          startMonth={balance.startMonth}
          closings={balance.closings}
          newKey={props.newKey}
          save={async (input) => {
            const action = open.type === "invest" ? props.investAction : props.redeemAction;
            return dialogAnswer(await action({ ...input, boxId: open.box.boxId }));
          }}
          onSaved={() =>
            done(open.type === "invest" ? SAVINGS_TOASTS.invested : SAVINGS_TOASTS.redeemed)
          }
          onClose={() => setOpen(null)}
          returnFocus={returnFocus}
        />
      ) : null}

      {open?.type === "value" ? (
        <UpdateValueDialog
          boxName={open.box.name}
          currentValueCents={open.box.currentValueCents}
          save={async (input) =>
            dialogAnswer(
              await props.updateValueAction({ boxId: open.box.boxId, value: input.value }),
            )
          }
          onSaved={() => done(SAVINGS_TOASTS.valueUpdated)}
          onClose={() => setOpen(null)}
          returnFocus={returnFocus}
        />
      ) : null}

      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}

interface HistoryProps {
  box: SavingsBoxV1;
  readOnly: boolean;
  load: SavingsScreenProps["loadMovementsAction"];
  remove: SavingsScreenProps["deleteMovementAction"];
  onRemoved: () => void;
}

/** F6 (NFR1.64): the history of a box, newest first, 50 at a time, with "Ver mais". */
function History({ box, readOnly, load, remove, onRemoved }: HistoryProps) {
  const [items, setItems] = useState<SavingsMovementV1[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<SavingsMovementV1 | null>(null);

  /** The answer of a page: the first one replaces the list, the next ones go after it. */
  const show = useCallback(
    (after: string | null, page: Awaited<ReturnType<HistoryProps["load"]>>) => {
      if (!page.ok) {
        setError(messageOf(page));
        return;
      }
      setItems((current) => [...(after ? (current ?? []) : []), ...page.value.items]);
      setCursor(page.value.nextCursor);
    },
    [],
  );

  async function fetchPage(after: string | null) {
    setLoading(true);
    setError(null);
    try {
      show(after, await load({ boxId: box.boxId, cursor: after }));
    } catch {
      setError(APP_MESSAGES.loadFailed);
    } finally {
      setLoading(false);
    }
  }

  // The first page, when the history opens; an answer after it closed is dropped.
  useEffect(() => {
    let live = true;
    load({ boxId: box.boxId, cursor: null })
      .then((page) => {
        if (live) show(null, page);
      })
      .catch(() => {
        if (live) setError(APP_MESSAGES.loadFailed);
      });
    return () => {
      live = false;
    };
  }, [box.boxId, load, show]);

  return (
    <section aria-label={`Histórico de ${box.name}`} data-testid={`savings-movements-${box.name}`}>
      {error ? (
        <p role="alert" className="type-caption">
          {error}{" "}
          <Button variant="link" size="sm" onClick={() => void fetchPage(null)}>
            Tentar de novo
          </Button>
        </p>
      ) : null}
      {items === null && !error ? (
        <p className="type-caption text-muted-foreground" aria-live="polite">
          Carregando…
        </p>
      ) : null}
      {items !== null && items.length === 0 ? (
        <p className="type-caption text-muted-foreground">Nenhuma aplicação nem resgate ainda.</p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="flex flex-col">
          {items.map((movement) => (
            <li
              key={movement.movementId}
              className="flex min-h-11 items-center gap-2 border-b border-border text-sm last:border-b-0"
              data-testid="savings-movement"
            >
              <span className="tabular-nums">{dateText(movement.occurredOn)}</span>
              <span className="flex-1">{movement.kind === "invest" ? "Aplicação" : "Resgate"}</span>
              <span className="tabular-nums">{formatBRL(movement.amountCents)}</span>
              {readOnly ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Apagar ${movement.kind === "invest" ? "aplicação" : "resgate"} de ${dateText(movement.occurredOn)}`}
                  data-testid="savings-movement-delete"
                  onClick={() => setDeleting(movement)}
                >
                  Apagar
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {cursor ? (
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          data-testid="savings-movements-more"
          onClick={() => void fetchPage(cursor)}
        >
          Ver mais
        </Button>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title="Apagar movimento?"
        impact={
          deleting
            ? (() => {
                const effect = deletionEffect(deleting);
                return deleteMovementEffect(
                  effect,
                  formatBRL(effect.amountCents),
                  monthWord(effect.month),
                );
              })()
            : ""
        }
        confirmLabel="Apagar"
        testId="savings-movement-confirm"
        onConfirm={async () => {
          if (!deleting) return null;
          try {
            const result = await remove({ boxId: box.boxId, movementId: deleting.movementId });
            if (!result.ok) return messageOf(result);
            onRemoved();
            return null;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setDeleting(null)}
      />
    </section>
  );
}
