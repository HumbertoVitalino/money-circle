"use client";

// Divisão (R8 of intent 261206 U1; F6–F9): the switcher and Perfil at the top, the tabs, the month
// navigation shared with the list and the summary ("?mes=YYYY-MM", BR19.6), the card "Sua renda no
// perfil em dezembro" read from Perfil > Rendimentos, the SplitPanel in the state of BR2.3, the
// consent with the new text and the visibility (SplitConsent), and "Parar de usar minha renda
// nesta Divisão" with its confirmation. The income itself is never typed here: it is the person's,
// in her profile (ADR-016). The month changes on the spot through the split action, with loading,
// the failure and "Tentar de novo". Nothing on this screen ever holds the income another member
// chose to hide: the server never sends it (BR2.5).
import { User } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useCallback, useRef, useState } from "react";
import type { SplitPageData } from "@/app/_server/income-split-use-cases";
import type { SplitView } from "@/income-split/application/read-split";
import type { IncomeVisibility } from "@/income-split/domain/income";
import { monthName } from "@/income-split/domain/month-split";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { OrganizerTabs } from "@/ui-kit/OrganizerTabs/OrganizerTabs";
import { INCOME_PATH, SplitConsent } from "@/ui-kit/SplitPanel/SplitConsent";
import { SplitPanel } from "@/ui-kit/SplitPanel/SplitPanel";
import { EmptyState, ErrorState, LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, SPLIT_TOASTS } from "../messages";

export interface SplitScreenProps {
  initial: SplitPageData;
  switcher?: ReactNode;
  loadMonth: (input: { organizerId: string; month: string }) => Promise<ActionResult<SplitView>>;
  giveConsent: (input: { organizerId: string }) => Promise<ActionResult<unknown>>;
  chooseVisibility: (input: {
    organizerId: string;
    visibility: IncomeVisibility;
  }) => Promise<ActionResult<unknown>>;
  withdrawConsent: (input: { organizerId: string }) => Promise<ActionResult<unknown>>;
}

type Status = "ready" | "loading" | "error" | "not_found";

/** The address of a month: the current month has no "?mes" (BR19.6). */
export function splitHref(month: string, currentMonth: string): string {
  return month === currentMonth ? "/divisao" : `/divisao?mes=${month}`;
}

/** F9: what withdrawing the consent does, said before it is done. */
export const WITHDRAW_IMPACT =
  "Os meses fechados em que todos estavam prontos ficam guardados como estão. Nos meses abertos, você volta a aparecer como quem falta. Sua renda no perfil não muda.";

function problemOf(result: ActionResult<unknown>): string | null {
  if (result.ok) return null;
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

export function SplitScreen(props: SplitScreenProps) {
  const { initial, switcher, loadMonth } = props;
  const { organizer } = initial;
  const [view, setView] = useState(initial.view);
  const [month, setMonth] = useState(initial.view.month);
  const [status, setStatus] = useState<Status>("ready");
  const [withdrawing, setWithdrawing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const request = useRef(0);
  const withdrawRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const withdrawn = useRef(false);
  const currentMonth = initial.view.currentMonth;

  /**
   * Reads a month. `refresh` reads the shown month again in place (after the consent, the
   * visibility or the withdrawal), so the focus of the control that was used is not lost.
   */
  const load = useCallback(
    async (target: string, refresh = false) => {
      const ticket = ++request.current;
      if (!refresh) {
        setMonth(target);
        setStatus("loading");
      }
      try {
        const result = await loadMonth({ organizerId: organizer.organizerId, month: target });
        if (ticket !== request.current) return;
        if (result.ok) {
          setView(result.value);
          setStatus("ready");
        } else {
          setStatus(result.kind === "not_found" ? "not_found" : "error");
        }
      } catch {
        if (ticket === request.current) setStatus("error");
      }
    },
    [loadMonth, organizer.organizerId],
  );

  function navigate(target: string) {
    window.history.pushState(null, "", splitHref(target, currentMonth));
    void load(target);
  }

  /** Runs a change of the member's own part and reads the month again; a failure is returned. */
  async function change(
    work: Promise<ActionResult<unknown>>,
    done: string,
  ): Promise<string | null> {
    const problem = problemOf(await work);
    if (problem) return problem;
    setToast(done);
    await load(view.month, true);
    return null;
  }

  const me = view.me;
  const name = monthName(view.month);

  return (
    <>
      <header className="flex items-center justify-between gap-4 pt-6">
        {switcher ?? (
          <h1 className="min-w-0 type-title break-words" data-testid="organizer-name">
            {organizer.name}
          </h1>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <Link
            href="/perfil"
            aria-label="Perfil"
            data-testid="profile-link"
            className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <User aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </header>

      <OrganizerTabs
        current="split"
        organizerKind={organizer.kind}
        activeMemberCount={organizer.activeMemberCount}
        month={month !== currentMonth ? month : null}
      />

      <main ref={mainRef} className="flex-1 pb-12" data-testid="split">
        <MonthNav month={month} currentMonth={currentMonth} onChange={navigate} />
        {status === "loading" ? (
          <div className="pt-6">
            <LoadingRows rows={3} />
          </div>
        ) : status === "error" ? (
          <ErrorState onRetry={() => void load(month)} />
        ) : status === "not_found" ? (
          <EmptyState>{APP_MESSAGES.notFound}</EmptyState>
        ) : (
          <>
            <section
              aria-labelledby="income-card-title"
              data-testid="income-card"
              className="mt-6 rounded-lg bg-card p-4 shadow-card"
            >
              <h3 id="income-card-title" className="text-xs leading-4 text-muted-foreground">
                Sua renda no perfil em {name}
              </h3>
              <p
                className="pt-1 text-[28px] leading-[34px] font-semibold tabular-nums"
                data-testid="income-card-amount"
              >
                {formatBRL(me.incomeCents)}
              </p>
              {me.frozenReason ? (
                <p className="pt-2 text-[13px] text-muted-foreground" data-testid="income-frozen">
                  {me.frozenReason}
                </p>
              ) : null}
              <Link
                href={INCOME_PATH}
                data-testid="income-card-link"
                className="mt-2 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Ver em Perfil &gt; Rendimentos
              </Link>
            </section>

            <SplitPanel
              status={view.status}
              splitTotalCents={view.splitTotalCents}
              members={view.members}
              missingText={view.missingText}
              keepRecordingText={view.keepRecordingText}
              frozenText={view.frozenText}
            />

            <SplitConsent
              // A month read again starts the block from the server's answer.
              key={`${view.month}:${String(me.hasConsent)}:${me.visibility}`}
              organizerName={organizer.name}
              hasConsent={me.hasConsent}
              visibility={me.visibility}
              deductionWarning={me.deductionWarning}
              noIncomeText={me.noIncomeText}
              onAccept={() =>
                change(
                  props.giveConsent({ organizerId: organizer.organizerId }),
                  SPLIT_TOASTS.consentGiven,
                )
              }
              onChooseVisibility={(visibility) =>
                change(
                  props.chooseVisibility({ organizerId: organizer.organizerId, visibility }),
                  SPLIT_TOASTS.visibilitySaved,
                )
              }
            />

            {me.hasConsent ? (
              <Button
                ref={withdrawRef}
                variant="ghost"
                className="mt-8"
                data-testid="income-withdraw"
                onClick={() => setWithdrawing(true)}
              >
                Parar de usar minha renda nesta Divisão
              </Button>
            ) : null}
          </>
        )}
      </main>

      <ConfirmDialog
        open={withdrawing}
        title="Parar de usar sua renda nesta Divisão?"
        impact={WITHDRAW_IMPACT}
        confirmLabel="Parar de usar"
        loadingLabel="Parando…"
        onConfirm={async () => {
          try {
            const result = await props.withdrawConsent({ organizerId: organizer.organizerId });
            if (!result.ok) return result.message;
            withdrawn.current = true;
            setToast(SPLIT_TOASTS.consentWithdrawn);
            // Read again before closing, so "Aceitar" is there to take the focus.
            await load(view.month, true);
            return null;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setWithdrawing(false)}
        // After a withdrawal the button goes away with the consent: the focus goes to "Aceitar".
        returnFocus={() => {
          const find = (testId: string) =>
            mainRef.current?.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
          const target = withdrawn.current
            ? (find("split-consent-accept") ?? find("income-card-link"))
            : withdrawRef.current;
          withdrawn.current = false;
          target?.focus();
        }}
        testId="withdraw-dialog"
      />
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
