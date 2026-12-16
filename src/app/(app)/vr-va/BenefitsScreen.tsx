"use client";

// R14, /vr-va (intent 261206, U7: F1 to F3, F6 and F7; BR1.1 to BR1.7). On top, each benefit not
// archived with its balance, always the total up to today (BR1.2), the negative one written with
// the sign and "(negativo)" (BR1.4), and [Registrar recarga], [Lançar gasto] (F4.1), [Recargas],
// [Renomear] and [Arquivar]; [Cadastrar benefício] while a kind is missing (BR1.1). Then "Onde gastei", for the
// chosen benefit and the month of MonthNav, one bar per organizer and category with the count of
// uses (BR1.7); the archived benefits collapsed, with [Restaurar] (BR1.6). The recharges come 50 at
// a time with "Ver mais" (NFR1.72), and one is deleted after a confirmation (F3.2). After a change
// the screen reads its data again (router.refresh). Each part has its own warning (BlockErrorBoundary
// and [Tentar de novo]), so one failure never takes the rest. Intent 261214, U4 (FR6.1, FR6.2,
// FR7.1): "Cadastrar benefício" is the one apricot action, and the action of the empty list, with
// the kitten asleep, while there is no benefit.
import { useRouter } from "next/navigation";
import { Collapsible } from "radix-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BenefitUsageData, BenefitsScreenData } from "@/app/_server/benefits-use-cases";
import type {
  BenefitKindV1,
  BenefitRechargePageV1,
  BenefitRechargeV1,
  BenefitV1,
} from "@/benefits/contracts/benefits-port.v1";
import { BENEFIT_KINDS, kindLabel } from "@/benefits/domain/benefit";
import { emptyUsageText } from "@/benefits/domain/usage";
import { categoryShares } from "@/monthly-overview/domain/category-shares";
import { formatBRL } from "@/shared-kernel/format-brl";
import { BlockErrorBoundary } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { Button } from "@/ui-kit/Button/Button";
import { CategoryBars } from "@/ui-kit/CategoryBars/CategoryBars";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { Icon } from "@/ui-kit/Icon/Icon";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { monthWord, signedAmount } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { EMPTY_TITLE, EmptyState, ErrorState, LoadingRows } from "@/ui-kit/States/States";
import { useMovedActionFocus } from "@/ui-kit/States/use-moved-action-focus";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import {
  APP_MESSAGES,
  archiveBenefitText,
  BENEFITS_TEXTS,
  BENEFITS_TOASTS,
  deleteRechargeText,
  usageCountText,
  usageTitle,
} from "../messages";
import { PanelQuickAdd, type PanelQuickAddProps } from "../painel/PanelQuickAdd";
import { BackLink } from "../PanelLink";
import { ScreenHeader } from "../ScreenHeader";
import { BenefitDialog, type DialogAnswer, RechargeDialog } from "./BenefitsDialogs";

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2). */
export const BENEFITS_EMPTY = "Que tal cadastrar seu VR ou VA para acompanhar o saldo?";

type Answer<T> = Promise<ActionResult<T>>;
type Recharge = { benefitId: string; amount: string; rechargedOn: string; idempotencyKey: string };

export interface BenefitsScreenProps {
  data: BenefitsScreenData;
  createAction: (input: { kind: BenefitKindV1; name: string }) => Answer<BenefitV1>;
  renameAction: (input: { benefitId: string; name: string }) => Answer<void>;
  archiveAction: (input: { benefitId: string }) => Answer<void>;
  restoreAction: (input: { benefitId: string }) => Answer<void>;
  rechargeAction: (input: Recharge) => Answer<{ rechargeId: string }>;
  deleteRechargeAction: (input: { benefitId: string; rechargeId: string }) => Answer<void>;
  loadRechargesAction: (input: {
    benefitId: string;
    cursor?: string | null;
  }) => Answer<BenefitRechargePageV1>;
  loadUsageAction: (input: { benefitId: string; month: string }) => Answer<BenefitUsageData>;
  /**
   * F4.1: [Lançar gasto] on each active benefit opens the quick record (R9) with the benefit
   * already chosen in "Pago com"; the organizer is chosen in the form. Absent, no button.
   */
  record?: Omit<PanelQuickAddProps, "launch">;
  /** Injected by the tests. */
  newKey?: () => string;
}

type Open =
  | { type: "create" }
  | { type: "rename"; benefit: BenefitV1 }
  | { type: "recharge"; benefit: BenefitV1 };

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

export function BenefitsScreen(props: BenefitsScreenProps) {
  const router = useRouter();
  const { benefits, today } = props.data;
  const [open, setOpen] = useState<Open | null>(null);
  const [archiving, setArchiving] = useState<BenefitV1 | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rechargesOf, setRechargesOf] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const openerRef = useRef<HTMLElement | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const done = useCallback(
    (message: string) => {
      setToast(message);
      setVersion((current) => current + 1);
      router.refresh();
    },
    [router],
  );

  async function run(benefitId: string, work: () => Answer<unknown>, message: string) {
    if (busyId) return;
    setBusyId(benefitId);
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

  const all = benefits.ok ? benefits.value : [];
  const active = all.filter((b) => !b.archived);
  const archived = all.filter((b) => b.archived);
  const missingKinds = BENEFIT_KINDS.filter((kind) => !active.some((b) => b.kind === kind));
  const empty = active.length === 0;
  const newBenefitRef = useMovedActionFocus(empty);

  /** The button that opened the dialog, or "Cadastrar benefício" when that one left meanwhile. */
  function returnFocus() {
    const opener = openerRef.current?.isConnected ? openerRef.current : newBenefitRef.current;
    opener?.focus();
  }

  const newBenefit = (
    <Button
      ref={newBenefitRef}
      variant="accent"
      size="lg"
      block={!empty}
      className={empty ? undefined : "mt-4"}
      data-testid="benefits-new"
      onClick={(event) => openFrom(event, { type: "create" })}
    >
      <Icon name="plus" />
      {BENEFITS_TEXTS.create}
    </Button>
  );

  return (
    <>
      <BackLink href="/painel" label="Voltar ao painel" testId="back-link" />
      <ScreenHeader title={BENEFITS_TEXTS.title} underBackLink />

      <main className="flex flex-col gap-6 pt-6">
        {error ? (
          <p
            role="alert"
            data-testid="benefits-error"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        <BlockErrorBoundary message={BENEFITS_TEXTS.blockError} block="benefits">
          {!benefits.ok ? (
            <ErrorState message={BENEFITS_TEXTS.blockError} onRetry={() => router.refresh()} />
          ) : empty ? (
            <div data-testid="benefits-empty">
              <EmptyState title={EMPTY_TITLE} action={newBenefit}>
                {BENEFITS_EMPTY}
              </EmptyState>
            </div>
          ) : (
            <ul className="flex flex-col gap-3" data-testid="benefits-list">
              {active.map((benefit) => (
                <li
                  key={benefit.benefitId}
                  className="flex flex-col gap-3 rounded-card bg-card p-4"
                  data-testid={`benefit-${benefit.kind}`}
                >
                  <p className="flex items-baseline justify-between gap-3 text-base font-bold">
                    <span className="min-w-0 break-words">
                      {benefit.name}
                      {benefit.name !== kindLabel(benefit.kind) ? (
                        <span className="ps-2 type-caption text-muted-foreground">
                          {kindLabel(benefit.kind)}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={`text-right tabular-nums ${benefit.balanceCents < 0 ? "text-destructive" : ""}`}
                      data-testid={`benefit-balance-${benefit.kind}`}
                    >
                      {signedAmount(benefit.balanceCents)}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      aria-label={`Registrar recarga no ${benefit.name}`}
                      data-testid={`benefit-recharge-${benefit.kind}`}
                      onClick={(event) => openFrom(event, { type: "recharge", benefit })}
                    >
                      Registrar recarga
                    </Button>
                    {props.record ? (
                      <PanelQuickAdd
                        {...props.record}
                        launch={{
                          benefitId: benefit.benefitId,
                          label: "Lançar gasto",
                          ariaLabel: `Lançar gasto pago com ${benefit.name}`,
                          testId: `benefit-launch-${benefit.kind}`,
                        }}
                      />
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={rechargesOf === benefit.benefitId}
                      aria-label={`Recargas do ${benefit.name}`}
                      data-testid={`benefit-recharges-${benefit.kind}`}
                      onClick={() =>
                        setRechargesOf(rechargesOf === benefit.benefitId ? null : benefit.benefitId)
                      }
                    >
                      Recargas
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Renomear ${benefit.name}`}
                      data-testid={`benefit-rename-${benefit.kind}`}
                      onClick={(event) => openFrom(event, { type: "rename", benefit })}
                    >
                      Renomear
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Arquivar ${benefit.name}`}
                      aria-disabled={busyId === benefit.benefitId}
                      data-testid={`benefit-archive-${benefit.kind}`}
                      onClick={(event) => {
                        openerRef.current = event.currentTarget;
                        setArchiving(benefit);
                      }}
                    >
                      Arquivar
                    </Button>
                  </div>
                  {rechargesOf === benefit.benefitId ? (
                    <Recharges
                      key={`${benefit.benefitId}-${version}`}
                      benefit={benefit}
                      load={props.loadRechargesAction}
                      remove={props.deleteRechargeAction}
                      onRemoved={() => done(BENEFITS_TOASTS.rechargeDeleted)}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {benefits.ok && !empty && missingKinds.length > 0 ? newBenefit : null}
        </BlockErrorBoundary>

        {benefits.ok && active.length > 0 ? (
          <BlockErrorBoundary message={BENEFITS_TEXTS.usageError} block="benefits-usage">
            <Usage
              key={version}
              active={active}
              initial={props.data.usage}
              currentMonth={props.data.month}
              load={props.loadUsageAction}
            />
          </BlockErrorBoundary>
        ) : null}

        {archived.length > 0 ? (
          <Collapsible.Root>
            <Collapsible.Trigger
              data-testid="benefits-archived"
              className="group flex min-h-11 w-full items-center justify-between rounded-full px-4 type-label text-muted-foreground hover:bg-muted"
            >
              {BENEFITS_TEXTS.archivedTitle} ({archived.length})
              <Icon
                name="expand"
                className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
              />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <ul className="mt-2 flex flex-col rounded-card bg-card px-4">
                {archived.map((benefit) => (
                  <li
                    key={benefit.benefitId}
                    className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 type-body break-words text-muted-foreground">
                      {benefit.name}{" "}
                      <span className="tabular-nums">{signedAmount(benefit.balanceCents)}</span>
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Restaurar ${benefit.name}`}
                      aria-disabled={busyId === benefit.benefitId}
                      data-testid={`benefit-restore-${benefit.benefitId}`}
                      onClick={() =>
                        void run(
                          benefit.benefitId,
                          () => props.restoreAction({ benefitId: benefit.benefitId }),
                          BENEFITS_TOASTS.restored,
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
      </main>

      {open?.type === "create" || open?.type === "rename" ? (
        <BenefitDialog
          kinds={open.type === "create" ? missingKinds : undefined}
          initialName={open.type === "rename" ? open.benefit.name : undefined}
          save={async (input) =>
            dialogAnswer(
              open.type === "rename"
                ? await props.renameAction({ benefitId: open.benefit.benefitId, name: input.name })
                : await props.createAction(input),
            )
          }
          onSaved={() =>
            done(open.type === "create" ? BENEFITS_TOASTS.created : BENEFITS_TOASTS.renamed)
          }
          onClose={() => setOpen(null)}
          returnFocus={returnFocus}
        />
      ) : null}

      {open?.type === "recharge" ? (
        <RechargeDialog
          benefitName={open.benefit.name}
          today={today}
          newKey={props.newKey}
          save={async (input) =>
            dialogAnswer(
              await props.rechargeAction({ ...input, benefitId: open.benefit.benefitId }),
            )
          }
          onSaved={() => done(BENEFITS_TOASTS.recharged)}
          onClose={() => setOpen(null)}
          returnFocus={returnFocus}
        />
      ) : null}

      <ConfirmDialog
        open={archiving !== null}
        title={archiving ? `Arquivar ${archiving.name}?` : ""}
        impact={archiving ? archiveBenefitText(archiving.name) : ""}
        confirmLabel="Arquivar"
        testId="benefit-archive-confirm"
        returnFocus={returnFocus}
        onConfirm={async () => {
          if (!archiving) return null;
          try {
            const result = await props.archiveAction({ benefitId: archiving.benefitId });
            if (!result.ok) return messageOf(result);
            done(BENEFITS_TOASTS.archived);
            return null;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setArchiving(null)}
      />

      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}

interface UsageProps {
  active: BenefitV1[];
  initial: BenefitsScreenData["usage"];
  currentMonth: string;
  load: BenefitsScreenProps["loadUsageAction"];
}

/** F6 (BR1.7): "Onde gastei o VR em dezembro", with the month and, with two, the benefit. */
function Usage({ active, initial, currentMonth, load }: UsageProps) {
  const first = active.find((b) => b.kind === "vr") ?? active[0]!;
  const initialId = initial.ok && initial.value.benefitId ? initial.value.benefitId : null;
  const [benefitId, setBenefitId] = useState(
    initialId && active.some((b) => b.benefitId === initialId) ? initialId : first.benefitId,
  );
  const [month, setMonth] = useState(currentMonth);
  // The server reads the use of the same first benefit (firstActive); a read that failed shows its
  // warning with [Tentar de novo].
  const [usage, setUsage] = useState<BenefitUsageData | null>(
    initial.ok && initial.value.benefitId === benefitId ? initial.value : null,
  );
  const [failed, setFailed] = useState(usage === null);
  const [loading, setLoading] = useState(false);
  const benefit = active.find((b) => b.benefitId === benefitId) ?? first;

  async function show(nextId: string, nextMonth: string) {
    setBenefitId(nextId);
    setMonth(nextMonth);
    setLoading(true);
    setFailed(false);
    try {
      const result = await load({ benefitId: nextId, month: nextMonth });
      if (result.ok) setUsage(result.value);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  const name = benefit.name;
  const monthName = monthWord(month);
  const bars = usage
    ? categoryShares(
        usage.lines.map((line) => ({
          categoryId: line.key,
          name: line.categoryName
            ? `${line.organizerName} · ${line.categoryName}`
            : line.organizerName,
          totalCents: line.totalCents,
        })),
        null,
      )
    : [];

  return (
    <section aria-labelledby="benefits-usage-title" data-testid="benefits-usage">
      {active.length > 1 ? (
        <div role="group" aria-label="Benefício" className="flex gap-2 pb-2">
          {active.map((option) => (
            <Button
              key={option.benefitId}
              size="sm"
              variant={option.benefitId === benefitId ? "primary" : "outline"}
              className={option.benefitId === benefitId ? "bg-muted" : undefined}
              aria-pressed={option.benefitId === benefitId}
              data-testid={`benefits-usage-${option.kind}`}
              onClick={() => void show(option.benefitId, month)}
            >
              {option.name}
            </Button>
          ))}
        </div>
      ) : null}
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        onChange={(next) => void show(benefitId, next)}
      />
      <h2 id="benefits-usage-title" className="pt-4 type-section">
        {usageTitle(name, monthName)}
      </h2>
      {failed ? (
        <ErrorState
          message={BENEFITS_TEXTS.usageError}
          onRetry={() => void show(benefitId, month)}
        />
      ) : loading || usage === null ? (
        <LoadingRows rows={3} />
      ) : usage.lines.length === 0 ? (
        <div data-testid="benefits-usage-empty">
          <EmptyState title={EMPTY_TITLE}>{emptyUsageText(name, month)}</EmptyState>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3 rounded-card bg-card p-4">
          <p className="type-caption text-muted-foreground" data-testid="benefits-usage-count">
            {usageCountText(usage.count, monthName)}
          </p>
          <CategoryBars bars={bars} />
        </div>
      )}
    </section>
  );
}

interface RechargesProps {
  benefit: BenefitV1;
  load: BenefitsScreenProps["loadRechargesAction"];
  remove: BenefitsScreenProps["deleteRechargeAction"];
  onRemoved: () => void;
}

/** F3 (BR1.5, NFR1.72): the recharges of a benefit, newest first, 50 at a time. */
function Recharges({ benefit, load, remove, onRemoved }: RechargesProps) {
  const [items, setItems] = useState<BenefitRechargeV1[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<BenefitRechargeV1 | null>(null);

  /** The answer of a page: the first one replaces the list, the next ones go after it. */
  const show = useCallback(
    (after: string | null, page: Awaited<ReturnType<RechargesProps["load"]>>) => {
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
      show(after, await load({ benefitId: benefit.benefitId, cursor: after }));
    } catch {
      setError(BENEFITS_TEXTS.rechargesError);
    } finally {
      setLoading(false);
    }
  }

  // The first page, when the history opens; an answer after it closed is dropped.
  useEffect(() => {
    let live = true;
    load({ benefitId: benefit.benefitId, cursor: null })
      .then((page) => {
        if (live) show(null, page);
      })
      .catch(() => {
        if (live) setError(BENEFITS_TEXTS.rechargesError);
      });
    return () => {
      live = false;
    };
  }, [benefit.benefitId, load, show]);

  return (
    <section
      aria-label={`Recargas do ${benefit.name}`}
      data-testid={`benefit-recharge-list-${benefit.kind}`}
    >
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
        <p className="type-caption text-muted-foreground">{BENEFITS_TEXTS.rechargesEmpty}</p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="flex flex-col">
          {items.map((recharge) => (
            <li
              key={recharge.rechargeId}
              className="flex min-h-11 items-center gap-2 border-b border-border text-sm last:border-b-0"
              data-testid="benefit-recharge-row"
            >
              <span className="flex-1 tabular-nums">{dateText(recharge.rechargedOn)}</span>
              <span className="tabular-nums">{formatBRL(recharge.amountCents)}</span>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Apagar recarga de ${dateText(recharge.rechargedOn)}`}
                data-testid="benefit-recharge-delete"
                onClick={() => setDeleting(recharge)}
              >
                Apagar
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {cursor ? (
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          data-testid="benefit-recharges-more"
          onClick={() => void fetchPage(cursor)}
        >
          Ver mais
        </Button>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title="Apagar recarga?"
        impact={
          deleting
            ? deleteRechargeText(
                formatBRL(deleting.amountCents),
                dateText(deleting.rechargedOn).slice(0, 5),
              )
            : ""
        }
        confirmLabel="Apagar"
        testId="benefit-recharge-confirm"
        onConfirm={async () => {
          if (!deleting) return null;
          try {
            const result = await remove({
              benefitId: benefit.benefitId,
              rechargeId: deleting.rechargeId,
            });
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
