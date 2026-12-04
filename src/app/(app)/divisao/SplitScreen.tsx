"use client";

// Divisão (T8, F1, F2, F6): the switcher and Perfil at the top, the tabs, the month navigation
// shared with the list and the summary ("?mes=YYYY-MM", BR19.6), the card "Sua renda de novembro"
// with "Informar" or "Editar" and the visibility, the SplitPanel in the state of BR20.10, and
// "Parar de usar minha renda" with its confirmation. The month changes on the spot through the
// split action, with loading, the failure and "Tentar de novo". Nothing on this screen ever holds
// the income another member chose to hide: the server never sends it (BR20.12).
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
import { IncomeDialog, type IncomeDialogResult } from "@/ui-kit/IncomeDialog/IncomeDialog";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { OrganizerTabs } from "@/ui-kit/OrganizerTabs/OrganizerTabs";
import { SplitPanel } from "@/ui-kit/SplitPanel/SplitPanel";
import { EmptyState, ErrorState, LoadingRows } from "@/ui-kit/States/States";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, SPLIT_TOASTS } from "../messages";

export interface SplitScreenProps {
  initial: SplitPageData;
  switcher?: ReactNode;
  loadMonth: (input: { organizerId: string; month: string }) => Promise<ActionResult<SplitView>>;
  saveIncome: (input: {
    organizerId: string;
    month: string;
    amountCents: number;
    visibility?: IncomeVisibility;
    acceptConsent?: boolean;
  }) => Promise<ActionResult<unknown>>;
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

const VISIBILITY_TEXT: Record<IncomeVisibility, string> = {
  proportion: "Visível: só a proporção",
  amount: "Visível: o valor",
};

function dialogResult(result: ActionResult<unknown>): IncomeDialogResult {
  return result.ok
    ? { ok: true }
    : { ok: false, message: result.message, retry: result.kind === "unexpected" };
}

export function SplitScreen(props: SplitScreenProps) {
  const { initial, switcher, loadMonth } = props;
  const { organizer } = initial;
  const [view, setView] = useState(initial.view);
  const [month, setMonth] = useState(initial.view.month);
  const [status, setStatus] = useState<Status>("ready");
  const [dialog, setDialog] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const request = useRef(0);
  const openRef = useRef<HTMLButtonElement>(null);
  const withdrawRef = useRef<HTMLButtonElement>(null);
  const withdrawn = useRef(false);
  const currentMonth = initial.view.currentMonth;

  /**
   * Reads a month. `refresh` reads the shown month again in place (after saving the income or
   * withdrawing the consent): the card stays mounted, so the focus given back by the dialog to
   * "Editar" or "Informar" is not lost (NFR8.6).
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

  const me = view.me;
  const name = monthName(view.month);

  return (
    <>
      <header className="flex items-center justify-between gap-4 pt-6">
        {switcher ?? (
          <h1
            className="font-display text-[40px] leading-[46px] font-semibold tracking-tight"
            data-testid="organizer-name"
          >
            {organizer.name}
          </h1>
        )}
        <Link
          href="/perfil"
          aria-label="Perfil"
          data-testid="profile-link"
          className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
        >
          <User aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <OrganizerTabs
        current="split"
        organizerKind={organizer.kind}
        activeMemberCount={organizer.activeMemberCount}
        month={month !== currentMonth ? month : null}
      />

      <main className="flex-1 pb-12" data-testid="split">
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
                Sua renda de {name}
              </h3>
              <p
                className="pt-1 text-[28px] leading-[34px] font-semibold tabular-nums"
                data-testid="income-card-amount"
              >
                {me.incomeCents !== null ? formatBRL(me.incomeCents) : "não informada"}
              </p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <p
                  className="text-[13px] text-muted-foreground"
                  data-testid="income-card-visibility"
                >
                  {VISIBILITY_TEXT[me.visibility]}
                </p>
                <Button
                  ref={openRef}
                  variant="outline"
                  size="sm"
                  data-testid="income-open"
                  onClick={() => setDialog(true)}
                >
                  {me.incomeCents !== null ? "Editar" : "Informar"}
                </Button>
              </div>
            </section>

            <SplitPanel
              status={view.status}
              splitTotalCents={view.splitTotalCents}
              members={view.members}
              missingText={view.missingText}
              frozenText={view.frozenText}
            />

            {me.hasConsent ? (
              <Button
                ref={withdrawRef}
                variant="ghost"
                className="mt-8"
                data-testid="income-withdraw"
                onClick={() => setWithdrawing(true)}
              >
                Parar de usar minha renda
              </Button>
            ) : null}
          </>
        )}
      </main>

      <IncomeDialog
        // A new month or a saved income opens with the values read again.
        key={`${view.month}:${me.incomeCents ?? "none"}:${me.visibility}`}
        open={dialog}
        onClose={() => setDialog(false)}
        returnFocus={() => openRef.current?.focus()}
        monthName={name}
        initialCents={me.suggestedCents}
        suggested={me.suggested}
        visibility={me.visibility}
        needsConsent={!me.hasConsent}
        deductionWarning={me.deductionWarning}
        changeWarning={me.changeWarning}
        frozenReason={me.frozenReason}
        save={async (input) =>
          dialogResult(
            await props.saveIncome({
              organizerId: organizer.organizerId,
              month: view.month,
              ...input,
            }),
          )
        }
        chooseVisibility={async (visibility) =>
          dialogResult(
            await props.chooseVisibility({ organizerId: organizer.organizerId, visibility }),
          )
        }
        onSaved={() => {
          setToast(SPLIT_TOASTS.incomeSaved);
          void load(view.month, true);
        }}
      />

      <ConfirmDialog
        open={withdrawing}
        title="Parar de usar sua renda?"
        impact="Os meses já fechados ficam guardados como estão. Suas rendas deste organizador são apagadas, e você volta a aparecer como quem falta nos meses abertos."
        confirmLabel="Parar de usar"
        loadingLabel="Parando…"
        onConfirm={async () => {
          try {
            const result = await props.withdrawConsent({ organizerId: organizer.organizerId });
            if (!result.ok) return result.message;
            withdrawn.current = true;
            setToast(SPLIT_TOASTS.consentWithdrawn);
            void load(view.month, true);
            return null;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setWithdrawing(false)}
        // After a withdrawal the button goes away with the consent: the focus goes to "Informar".
        returnFocus={() => {
          const target = withdrawn.current ? openRef.current : withdrawRef.current;
          withdrawn.current = false;
          (target ?? openRef.current)?.focus();
        }}
        testId="withdraw-dialog"
      />
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
