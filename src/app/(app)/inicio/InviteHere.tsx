"use client";

// Inviting from Lançamentos (intent 261220). FR2.3: "Criar organizador" of the switcher comes here
// with `?convidar=1`, which opens the sheet once, with "Agora não", and leaves the address, so
// reloading or coming back does not open it again. FR6.1: while the person is alone in a shared
// organizer, a notice says so, with the state of the invitation or the button to invite. The button
// is calm: the apricot of this screen is to register an expense (FR6.2 of intent 261214).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/ui-kit/Button/Button";
import type { ActionResult } from "../app-handlers";
import { InviteDialog } from "../invite/InviteDialog";
import { invitationStatus } from "../messages";
import type { InviteAnswer } from "../organizer-handlers";

export interface InviteHereProps {
  organizerId: string;
  /** Nobody else has entered this organizer yet. */
  alone: boolean;
  invitations: { invitationId: string; email: string; expiresAt: string }[];
  /** The organizer has just been created (`?convidar=1`). */
  offer: boolean;
  inviteAction: (input: {
    organizerId: string;
    email: string;
  }) => Promise<ActionResult<InviteAnswer>>;
}

export function InviteHere({
  organizerId,
  alone,
  invitations,
  offer,
  inviteAction,
}: InviteHereProps) {
  const router = useRouter();
  const [inviting, setInviting] = useState<"offered" | "asked" | null>(offer ? "offered" : null);
  const noticeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!offer) return;
    const address = new URL(window.location.href);
    address.searchParams.delete("convidar");
    window.history.replaceState(null, "", `${address.pathname}${address.search}`);
  }, [offer]);

  return (
    <>
      {alone ? (
        <section
          ref={noticeRef}
          aria-label="Convite para este organizador"
          data-testid="alone-notice"
          className="mt-4 flex flex-col items-start gap-3 rounded-card bg-card p-4"
        >
          <p className="type-body">
            Só você está neste organizador. A Divisão aparece quando a outra pessoa entrar.
          </p>
          {invitations.length > 0 ? (
            <>
              {invitations.map((invitation) => (
                <p
                  key={invitation.invitationId}
                  className="max-w-full type-label break-words"
                  data-testid="alone-invitation"
                >
                  {invitationStatus(invitation)}
                </p>
              ))}
              <Link
                href="/membros"
                data-testid="alone-see-invitation"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Ver o convite
              </Link>
            </>
          ) : (
            <Button
              variant="outline"
              size="lg"
              data-testid="alone-invite"
              onClick={() => setInviting("asked")}
            >
              Convidar alguém
            </Button>
          )}
        </section>
      ) : null}
      {inviting ? (
        <InviteDialog
          invite={(email) => inviteAction({ organizerId, email })}
          cancelLabel={inviting === "offered" ? "Agora não" : "Cancelar"}
          onInvited={() => router.refresh()}
          onClose={() => setInviting(null)}
          // The button may have left with the invitation: the link in its place takes the focus.
          returnFocus={() => noticeRef.current?.querySelector<HTMLElement>("a, button")?.focus()}
        />
      ) : null}
    </>
  );
}
