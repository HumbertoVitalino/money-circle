"use client";

// The guided steps of who just arrived (intent 261220; FR1.1 to FR1.7, FR2.1, FR2.2, FR3.1 to FR3.5,
// NFR1, NFR3), in place of the welcome of intent 261206. One subject per screen: how she is going to
// use it, the organizer, the invitation, the income and what is done and missing. Each screen says
// which step it is, has one apricot action, "Pular" and "Fazer depois". The answers go to the server
// as they are given, and here they change the facts by the same rules the server reads them with, so
// closing the app and coming back goes on from the first step still missing. The focus goes to the
// title of each new screen, which a screen reader then says. The kitten stays where nobody types.
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { ActionResult } from "@/app/(app)/app-handlers";
import {
  type InviteCall,
  InviteForm,
  InviteSendButton,
  useInviteForm,
} from "@/app/(app)/invite/InviteForm";
import { InviteSent } from "@/app/(app)/invite/InviteSent";
import { OpenOrganizerButton, type SwitchAction } from "@/app/(app)/OpenOrganizer";
import { APP_MESSAGES, invitationStatus, organizerMessage } from "@/app/(app)/messages";
import type { InviteAnswer } from "@/app/(app)/organizer-handlers";
import { incomeFormResult } from "@/app/(app)/perfil/rendimentos/income-form-result";
import { cn } from "@/lib/utils";
import {
  type FirstStepsFacts,
  type GuidedStep,
  pathOf,
  referenceOrganizer,
  type UsageMode,
  viewOf,
} from "@/onboarding/domain/first-steps";
import {
  positionOf,
  stepAfter,
  withIncome,
  withInvitation,
  withOrganizer,
  withUsage,
} from "@/onboarding/domain/guided-flow";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import { invitationExpiry } from "@/organizers/domain/invitation";
import { validateOrganizerName } from "@/organizers/domain/organizer-name";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { Button, buttonVariants } from "@/ui-kit/Button/Button";
import { FirstStepsList } from "@/ui-kit/FirstStepsCard/FirstStepsList";
import { IncomeSourceForm } from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";
import { SplitExplanation } from "@/ui-kit/SplitExplanation/SplitExplanation";
import { TextField } from "@/ui-kit/TextField/TextField";

type Answer<T> = Promise<ActionResult<T>>;

export interface GuidedStepsProps {
  initial: FirstStepsFacts;
  /** Null when nothing is missing: she goes on to the panel. */
  start: GuidedStep | null;
  /** The current month in São Paulo, from the server. */
  currentMonth: MonthRef;
  chooseAction: (input: { mode: UsageMode }) => Answer<void>;
  createAction: (input: { name: string }) => Answer<OrganizerCreated>;
  inviteAction: (input: { organizerId: string; email: string }) => Answer<InviteAnswer>;
  incomeAction: (input: {
    name: string;
    defaultCents: number;
    startMonth: string;
  }) => Answer<unknown>;
  /** Opens the Divisão of the organizer she is in, when only her part is missing there. */
  switchAction: SwitchAction;
  /** Leaves the steps: they do not open by themselves again (FR1.5). */
  leaveAction: () => Answer<void>;
}

const SUGGESTED_NAME = "Casa";

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

export function GuidedSteps(props: GuidedStepsProps) {
  const router = useRouter();
  const [facts, setFacts] = useState(props.initial);
  const [screen, setScreen] = useState<GuidedStep | "summary" | null>(props.start);
  const [skipped, setSkipped] = useState<ReadonlySet<GuidedStep>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ text: string; retry: () => void } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shown = useRef(screen);

  // A new screen: its title takes the focus, so it is what a screen reader says next.
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    titleRef.current?.focus();
    window.scrollTo?.(0, 0);
  }, [screen]);

  // Nothing missing when she arrived (an old link, or the back button). Read once: each answer of the
  // server renders the page again, and after the last one nothing is missing while she reads the summary.
  const [nothingToDo] = useState(props.start === null);
  useEffect(() => {
    if (nothingToDo) router.replace("/painel");
  }, [nothingToDo, router]);

  /** Runs one call at a time; a failure stays on the screen with "Tentar de novo". */
  async function run<T>(call: () => Answer<T>, done: (value: T) => void, retry: () => void) {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await call();
      if (result.ok) done(result.value);
      else setFailure({ text: messageOf(result), retry });
    } catch {
      setFailure({ text: APP_MESSAGES.unexpected, retry });
    } finally {
      setBusy(false);
    }
  }

  function goOn(current: GuidedStep, next: FirstStepsFacts, without = skipped) {
    setFailure(null);
    setFacts(next);
    setScreen(stepAfter(next, current, without) ?? "summary");
  }

  function skip(current: GuidedStep) {
    if (busy) return;
    const without = new Set(skipped).add(current);
    setSkipped(without);
    goOn(current, facts, without);
  }

  function leave() {
    void run(props.leaveAction, () => router.push("/painel"), leave);
  }

  function choose(mode: UsageMode) {
    void run(
      () => props.chooseAction({ mode }),
      () => goOn("usage", withUsage(facts, mode)),
      () => choose(mode),
    );
  }

  function create(name: string) {
    void run(
      () => props.createAction({ name }),
      (created) => goOn("organizer", withOrganizer(facts, created)),
      () => create(name),
    );
  }

  if (screen === null) return null;

  const frame = {
    titleRef,
    busy,
    failure,
    onLeave: leave,
    ...(screen === "summary"
      ? {}
      : { position: positionOf(facts, screen), onSkip: () => skip(screen) }),
  };

  if (screen === "usage") {
    return (
      <StepFrame
        {...frame}
        key="usage"
        id="usage"
        title="Como você vai usar?"
        before={
          <>
            <BrandMascot pose="playing" className="mx-auto mb-2 h-auto w-[180px] max-w-full" />
            <p className="text-center type-body" data-testid="guided-welcome">
              Que bom ter você aqui!
            </p>
          </>
        }
      >
        <UsageOption
          accent
          disabled={busy}
          testId="usage-shared"
          label="Com outra pessoa"
          text="Para dividir as contas da casa, de uma viagem ou do que vocês quiserem."
          onChoose={() => choose("shared")}
        />
        <UsageOption
          disabled={busy}
          testId="usage-solo"
          label="Só para mim"
          text="Para cuidar dos seus gastos e ver quanto sobra no mês."
          onChoose={() => choose("solo")}
        />
      </StepFrame>
    );
  }

  if (screen === "organizer") {
    return <OrganizerStep key="organizer" frame={frame} busy={busy} onCreate={create} />;
  }

  const organizer = referenceOrganizer(facts);
  if (screen === "invite" && organizer) {
    return (
      <InviteStep
        key="invite"
        frame={frame}
        organizerName={organizer.name}
        invite={(email) => props.inviteAction({ organizerId: organizer.organizerId, email })}
        onGoOn={(answer) =>
          goOn(
            "invite",
            withInvitation(facts, organizer.organizerId, {
              email: answer.email,
              expiresAt: invitationExpiry(new Date()).toISOString(),
            }),
          )
        }
      />
    );
  }

  if (screen === "income") {
    return (
      <IncomeStep
        key="income"
        frame={frame}
        titleRef={titleRef}
        divides={pathOf(facts) !== "solo"}
        currentMonth={props.currentMonth}
        incomeAction={props.incomeAction}
        onSaved={() => goOn("income", withIncome(facts))}
      />
    );
  }

  const view = viewOf(facts);
  const allDone = view.steps.every((step) => step.state !== "todo");
  // Who was invited and informed the income is one answer away from the Divisão (FR4.3).
  const split =
    facts.hasIncome && view.steps.some((step) => step.id === "consent" && step.state === "todo")
      ? view.organizer
      : null;
  return (
    <StepFrame
      {...frame}
      key="summary"
      id="summary"
      position="Fim dos passos"
      title={allDone ? "Tudo pronto!" : "Por enquanto é isso"}
      before={<BrandMascot pose="playing" className="mx-auto mb-2 h-auto w-[140px] max-w-full" />}
      action={
        <>
          {split ? (
            <OpenOrganizerButton
              organizerId={split.organizerId}
              path="/divisao"
              switchAction={props.switchAction}
              variant="accent"
              size="lg"
              block
              testId="guided-open-split"
            >
              Abrir a Divisão
            </OpenOrganizerButton>
          ) : null}
          <Button
            variant={split ? "link" : "accent"}
            size="lg"
            block
            disabled={busy}
            data-testid="guided-finish"
            onClick={leave}
          >
            Ir para o Painel
          </Button>
        </>
      }
    >
      <div className="rounded-card bg-card px-4 py-1">
        <FirstStepsList view={view} statusOfInvitation={invitationStatus} />
      </div>
      {view.invitation && view.otherMembers.length === 0 ? (
        <p className="type-body" data-testid="guided-split-later">
          A Divisão aparece quando a outra pessoa entrar.
        </p>
      ) : null}
      {allDone ? null : (
        <p className="type-body text-muted-foreground">
          O que falta fica no cartão Primeiros passos do Painel.
        </p>
      )}
    </StepFrame>
  );
}

interface Frame {
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  busy: boolean;
  failure: { text: string; retry: () => void } | null;
  onLeave: () => void;
  position?: string;
  onSkip?: () => void;
}

/** The common shape of every screen: the step, the title, the subject and the ways on. */
function StepFrame({
  id,
  title,
  before,
  children,
  action,
  titleRef,
  busy,
  failure,
  position,
  onSkip,
  onLeave,
}: Frame & {
  id: string;
  title: string;
  before?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="guided-title"
      data-testid="guided-steps"
      data-step={id}
      className="flex flex-1 flex-col gap-6 pt-6"
    >
      {before ? <div>{before}</div> : null}
      <div className="flex flex-col gap-1">
        {position ? (
          <p className="type-caption text-muted-foreground" data-testid="guided-position">
            {position}
          </p>
        ) : null}
        <h1
          ref={titleRef}
          id="guided-title"
          tabIndex={-1}
          className="type-title outline-none"
          data-testid="guided-title"
        >
          {title}
        </h1>
      </div>
      <div className="flex flex-1 flex-col gap-4">{children}</div>
      {failure ? (
        <div role="alert" data-testid="guided-error" className="flex flex-col gap-2">
          <p className="type-label text-destructive">{failure.text}</p>
          <Button
            variant="outline"
            size="lg"
            className="self-start"
            data-testid="guided-retry"
            onClick={failure.retry}
          >
            Tentar de novo
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        {action}
        {id !== "summary" ? (
          <div className="flex gap-2">
            {onSkip ? (
              <Button
                variant="link"
                size="lg"
                className="flex-1"
                disabled={busy}
                data-testid="guided-skip"
                onClick={onSkip}
              >
                Pular
              </Button>
            ) : null}
            <Button
              variant="link"
              size="lg"
              className="flex-1"
              disabled={busy}
              data-testid="guided-defer"
              onClick={onLeave}
            >
              Fazer depois
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function UsageOption({
  label,
  text,
  accent = false,
  disabled,
  testId,
  onChoose,
}: {
  label: string;
  text: string;
  accent?: boolean;
  disabled: boolean;
  testId: string;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      data-testid={testId}
      onClick={onChoose}
      className={cn(
        buttonVariants({ variant: accent ? "accent" : "outline", block: true }),
        "h-auto flex-col items-start gap-1 rounded-card p-4 text-left whitespace-normal",
      )}
    >
      <span className="text-base font-bold">{label}</span>
      <span className="text-sm font-normal">{text}</span>
    </button>
  );
}

function OrganizerStep({
  frame,
  busy,
  onCreate,
}: {
  frame: Frame;
  busy: boolean;
  onCreate: (name: string) => void;
}) {
  const formId = useId();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | undefined>();

  function type(next: string) {
    setName(next);
    setProblem(undefined);
  }

  function submit() {
    const valid = validateOrganizerName(name);
    if (valid.ok) onCreate(name);
    else setProblem(organizerMessage(valid.error.reason));
  }

  return (
    <StepFrame
      {...frame}
      id="organizer"
      title="Crie um organizador"
      // "Tentar de novo" sends the name that is on the screen.
      failure={frame.failure ? { ...frame.failure, retry: submit } : null}
      action={
        <Button
          type="submit"
          form={formId}
          variant="accent"
          size="lg"
          block
          disabled={busy}
          data-testid="guided-create"
        >
          {busy ? "Criando…" : "Criar organizador"}
        </Button>
      }
    >
      <p className="type-body">
        Um organizador é o lugar dos gastos que vocês dividem, como “Casa” ou “Viagem”. Você pode
        ter mais de um.
      </p>
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          label="Nome do organizador"
          value={name}
          autoComplete="off"
          data-testid="guided-organizer-name"
          error={problem}
          onChange={(event) => type(event.target.value)}
        />
        <Button
          variant="outline"
          className="h-11 self-start"
          aria-label={`Usar o nome ${SUGGESTED_NAME}`}
          data-testid="guided-suggestion"
          onClick={() => type(SUGGESTED_NAME)}
        >
          {SUGGESTED_NAME}
        </Button>
      </form>
    </StepFrame>
  );
}

function InviteStep({
  frame,
  organizerName,
  invite,
  onGoOn,
}: {
  frame: Frame;
  organizerName: string;
  invite: InviteCall;
  onGoOn: (answer: InviteAnswer) => void;
}) {
  const formId = useId();
  const [answer, setAnswer] = useState<InviteAnswer | null>(null);
  const form = useInviteForm(invite, setAnswer);
  if (answer) {
    return (
      <StepFrame
        {...frame}
        id="invite"
        title={`Convide para ${organizerName}`}
        onSkip={undefined}
        action={
          <Button
            variant={answer.emailSent ? "accent" : "outline"}
            size="lg"
            block
            data-testid="guided-continue"
            onClick={() => onGoOn(answer)}
          >
            Continuar
          </Button>
        }
      >
        <InviteSent answer={answer} />
      </StepFrame>
    );
  }
  return (
    <StepFrame
      {...frame}
      id="invite"
      title={`Convide para ${organizerName}`}
      busy={frame.busy || form.sending}
      action={<InviteSendButton formId={formId} sending={form.sending} />}
    >
      {/* Without a check on leaving the field: its message would move "Pular" under the finger. */}
      <InviteForm formId={formId} form={form} checkOnBlur={false} />
    </StepFrame>
  );
}

function IncomeStep({
  frame,
  titleRef,
  divides,
  currentMonth,
  incomeAction,
  onSaved,
}: {
  frame: Frame;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  /** She shares the bills: the income serves the Divisão (FR1.4). */
  divides: boolean;
  currentMonth: MonthRef;
  incomeAction: GuidedStepsProps["incomeAction"];
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <StepFrame
        {...frame}
        id="income"
        title="Informe sua renda"
        action={
          <Button
            ref={openRef}
            variant="accent"
            size="lg"
            block
            data-testid="guided-income"
            onClick={() => setOpen(true)}
          >
            Informar minha renda
          </Button>
        }
      >
        {divides ? (
          <>
            <SplitExplanation className="rounded-card bg-card p-4" />
            <p className="type-body text-muted-foreground">
              Sua renda fica no seu perfil. Na Divisão, você escolhe se mostra o valor ou só a
              proporção.
            </p>
          </>
        ) : (
          <p className="type-body" data-testid="income-solo-text">
            Conte quanto você recebe para ver quanto sobra no mês. O valor fica só com você.
          </p>
        )}
      </StepFrame>
      {open ? (
        <IncomeSourceForm
          mode={{ type: "create" }}
          currentMonth={currentMonth}
          save={async (draft) =>
            incomeFormResult(
              await incomeAction({
                name: draft.name,
                defaultCents: draft.defaultCents,
                startMonth: draft.month,
              }),
            )
          }
          onSaved={onSaved}
          onClose={() => setOpen(false)}
          // Saved, the button left with its screen: the title of the new one takes the focus.
          returnFocus={() =>
            (openRef.current?.isConnected ? openRef.current : titleRef.current)?.focus()
          }
        />
      ) : null}
    </>
  );
}
