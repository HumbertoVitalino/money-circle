"use client";

// Membros (T12, F3–F8): "Você e Ana estão neste organizador.", the active members by joining date
// and the pending invitations with "Reenviar" and "Cancelar". Every member sees "Convidar
// alguém"; only the owner sees "Remover" and "Apagar organizador"; a member sees "Sair deste
// organizador". Destructive actions ask in the ConfirmDialog. The lists come from the page,
// which is read again after each change. Intent 261214, U4 (FR6.1, FR6.2): the title of the screen
// with the switcher under it (OrganizerHeader); it already says "Membros", so the title of the list
// is only for screen readers. "Convidar alguém" is the only apricot action. Intent 261220 (FR3.2 to
// FR3.7): sending and resending end in the same result, with the link to share.
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useRef, useState } from "react";
import type { MembersView } from "@/organizers/application/members";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { OrganizerTabs } from "@/ui-kit/OrganizerTabs/OrganizerTabs";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { deleteImpactText, invitationDates, membersSentence, ORGANIZER_TEXTS } from "../messages";
import { InviteDialog } from "../invite/InviteDialog";
import type { InviteAnswer } from "../organizer-handlers";
import { OrganizerHeader } from "../ScreenHeader";

type Target = { organizerId: string };

export interface MembersScreenProps {
  view: MembersView;
  switcher?: ReactNode;
  inviteAction: (input: Target & { email: string }) => Promise<ActionResult<InviteAnswer>>;
  resendAction: (input: Target & { invitationId: string }) => Promise<ActionResult<InviteAnswer>>;
  cancelAction: (
    input: Target & { invitationId: string },
  ) => Promise<ActionResult<{ invitationId: string }>>;
  removeAction: (
    input: Target & { membershipId: string },
  ) => Promise<ActionResult<{ membershipId: string }>>;
  leaveAction: (input: Target) => Promise<ActionResult<void>>;
  deleteAction: (input: Target) => Promise<ActionResult<{ organizerId: string }>>;
}

type Confirming =
  { type: "leave" } | { type: "delete" } | { type: "remove"; membershipId: string; name: string };

function failure<T>(result: ActionResult<T>): string | null {
  if (result.ok) return null;
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

const ROW = "flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0";

export function MembersScreen(props: MembersScreenProps) {
  const { view } = props;
  const target = { organizerId: view.organizerId };
  const router = useRouter();
  // The sheet of the invitation: the form, or the result of a resending (FR3.6).
  const [inviting, setInviting] = useState<{ sent: InviteAnswer | null } | null>(null);
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [emailFailed, setEmailFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const dismissToast = useCallback(() => setToast(null), []);

  const isOwner = view.myRole === "owner";
  const others = view.members.filter((m) => !m.isMe).map((m) => m.displayName);

  function remember(element: EventTarget | null) {
    opener.current = element instanceof HTMLElement ? element : null;
  }

  function afterSend(answer: InviteAnswer) {
    // The result shows in the sheet; a failed email also stays said here, with "Reenviar".
    setEmailFailed(answer.emailSent ? null : answer.invitationId);
    router.refresh();
  }

  async function resend(invitationId: string) {
    if (busy) return;
    setBusy(invitationId);
    setError(null);
    try {
      const result = await props.resendAction({ ...target, invitationId });
      if (result.ok) {
        afterSend(result.value);
        setInviting({ sent: result.value });
      } else {
        setError(failure(result));
      }
    } catch {
      setError("Algo deu errado. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  async function cancel(invitationId: string) {
    if (busy) return;
    setBusy(invitationId);
    setError(null);
    try {
      const result = await props.cancelAction({ ...target, invitationId });
      if (result.ok) {
        if (emailFailed === invitationId) setEmailFailed(null);
        setToast(ORGANIZER_TEXTS.inviteCancelled);
        router.refresh();
      } else {
        setError(failure(result));
      }
    } catch {
      setError("Algo deu errado. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  async function confirm(): Promise<string | null> {
    if (!confirming) return null;
    if (confirming.type === "remove") {
      const result = await props.removeAction({ ...target, membershipId: confirming.membershipId });
      if (!result.ok) return failure(result);
      setToast(ORGANIZER_TEXTS.memberRemoved(confirming.name));
      router.refresh();
      return null;
    }
    const result =
      confirming.type === "leave"
        ? await props.leaveAction(target)
        : await props.deleteAction(target);
    if (!result.ok) return failure(result);
    router.push("/inicio");
    router.refresh();
    return null;
  }

  const dialog = (() => {
    if (!confirming) return null;
    if (confirming.type === "leave") {
      return {
        title: `Sair de ${view.organizerName}?`,
        impact: `Você deixa de ver ${view.organizerName}. Os lançamentos que você fez continuam lá, como ex-membro.`,
        confirmLabel: "Sair",
        loadingLabel: "Saindo…",
      };
    }
    if (confirming.type === "remove") {
      return {
        title: `Remover ${confirming.name}?`,
        impact: `${confirming.name} deixa de ver ${view.organizerName}. Os lançamentos dela continuam, como ex-membro.`,
        confirmLabel: "Remover",
        loadingLabel: "Removendo…",
      };
    }
    const text = deleteImpactText(
      view.organizerName,
      view.deleteImpact ?? { transactionCount: 0, memberCount: 0 },
    );
    return { ...text, confirmLabel: "Apagar", loadingLabel: "Apagando…" };
  })();

  return (
    <>
      <OrganizerHeader
        title="Membros"
        organizerName={view.organizerName}
        switcher={props.switcher}
      />
      <OrganizerTabs
        current="members"
        organizerKind="shared"
        activeMemberCount={view.members.length}
      />

      <main className="flex-1 pt-6">
        <p className="type-body" data-testid="members-sentence">
          {membersSentence(others)}
        </p>

        {error ? (
          <p
            role="alert"
            className="mt-4 text-sm font-medium text-destructive"
            data-testid="members-error"
          >
            {error}
          </p>
        ) : null}
        {emailFailed ? (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-2 rounded-card bg-muted px-4 py-3"
            data-testid="invite-email-failed"
          >
            <p className="text-sm text-foreground">{ORGANIZER_TEXTS.inviteEmailFailed}</p>
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              aria-disabled={busy === emailFailed}
              data-testid="invite-email-failed-resend"
              onClick={(event) => {
                remember(event.currentTarget);
                void resend(emailFailed);
              }}
            >
              Reenviar
            </Button>
          </div>
        ) : null}

        <section aria-labelledby="members-title" className="mt-4">
          <h2 id="members-title" className="sr-only">
            Membros
          </h2>
          <ul className="rounded-card bg-card px-4" data-testid="members-list">
            {view.members.map((member) => (
              <li
                key={member.membershipId}
                className={ROW}
                data-testid={`member-row-${member.displayName}`}
              >
                <span className="min-w-0 flex-1 text-base break-words">
                  {member.displayName}
                  {member.isMe ? <span className="text-muted-foreground"> (você)</span> : null}
                </span>
                {member.role === "owner" ? (
                  <span className="type-caption text-muted-foreground" data-testid="member-owner">
                    Dona
                  </span>
                ) : null}
                {isOwner && !member.isMe ? (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Remover ${member.displayName}`}
                    data-testid={`member-remove-${member.displayName}`}
                    onClick={(event) => {
                      remember(event.currentTarget);
                      setConfirming({
                        type: "remove",
                        membershipId: member.membershipId,
                        name: member.displayName,
                      });
                    }}
                  >
                    Remover
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        {view.invitations.length > 0 ? (
          <section aria-labelledby="invitations-title" className="mt-8">
            <h2 id="invitations-title" className="mb-2 type-section">
              Convites pendentes
            </h2>
            <ul className="rounded-card bg-card px-4" data-testid="invitations-list">
              {view.invitations.map((invitation) => (
                <li
                  key={invitation.invitationId}
                  className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0"
                  data-testid={`invitation-row-${invitation.email}`}
                >
                  <span className="text-base break-all">{invitation.email}</span>
                  <span className="type-caption text-muted-foreground">
                    {invitationDates(invitation.sentAt, invitation.expiresAt)}
                  </span>
                  <span className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Reenviar convite para ${invitation.email}`}
                      aria-disabled={busy === invitation.invitationId}
                      data-testid={`invitation-resend-${invitation.email}`}
                      onClick={(event) => {
                        remember(event.currentTarget);
                        void resend(invitation.invitationId);
                      }}
                    >
                      Reenviar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Cancelar convite para ${invitation.email}`}
                      aria-disabled={busy === invitation.invitationId}
                      data-testid={`invitation-cancel-${invitation.email}`}
                      onClick={() => void cancel(invitation.invitationId)}
                    >
                      Cancelar
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-8 flex flex-col gap-3">
          <Button
            variant="accent"
            size="lg"
            block
            data-testid="invite-button"
            onClick={(event) => {
              remember(event.currentTarget);
              setInviting({ sent: null });
            }}
          >
            Convidar alguém
          </Button>
          {isOwner ? (
            <Button
              variant="destructive"
              block
              data-testid="delete-organizer"
              onClick={(event) => {
                remember(event.currentTarget);
                setConfirming({ type: "delete" });
              }}
            >
              Apagar organizador
            </Button>
          ) : (
            <Button
              variant="destructive"
              block
              data-testid="leave-organizer"
              onClick={(event) => {
                remember(event.currentTarget);
                setConfirming({ type: "leave" });
              }}
            >
              Sair deste organizador
            </Button>
          )}
        </div>
      </main>

      {inviting ? (
        <InviteDialog
          invite={(email) => props.inviteAction({ ...target, email })}
          onInvited={afterSend}
          sent={inviting.sent}
          onClose={() => setInviting(null)}
          returnFocus={() => opener.current?.focus()}
        />
      ) : null}
      {dialog ? (
        <ConfirmDialog
          open
          title={dialog.title}
          impact={dialog.impact}
          confirmLabel={dialog.confirmLabel}
          loadingLabel={dialog.loadingLabel}
          onConfirm={confirm}
          onClose={() => setConfirming(null)}
          returnFocus={() => opener.current?.focus()}
        />
      ) : null}
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
