// An open invitation before signing in (intent 261220; FR4.1): who invited, to which organizer, what
// Orçabeto is, and that the account has to be of the email of the invitation. The invited email
// itself is never shown to whoever only has the link (NFR2); the ones who go on with another email
// are told after they sign in. The code stays in its cookie through both ways in.
import Link from "next/link";
import { inviteBannerText } from "@/app/(auth)/InviteBanner";
import { PRODUCT_SENTENCE } from "@/organizers/domain/invitation-share";
import { buttonVariants } from "@/ui-kit/Button/Button";

export function InvitationWelcome({
  organizerName,
  inviterName,
}: {
  organizerName: string;
  inviterName: string | null;
}) {
  return (
    <section
      aria-labelledby="invitation-title"
      className="flex flex-col gap-6"
      data-testid="invitation-welcome"
    >
      <div className="flex flex-col gap-3">
        <h1 id="invitation-title" className="type-title break-words" data-testid="invitation-who">
          {inviteBannerText(organizerName, inviterName)}
        </h1>
        <p className="type-body" data-testid="invitation-product">
          {PRODUCT_SENTENCE}
        </p>
        <p
          className="rounded-field bg-muted px-4 py-3 type-body text-foreground"
          data-testid="invitation-same-email"
        >
          Use o mesmo email em que você recebeu o convite.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <Link
          href="/criar-conta"
          className={buttonVariants({ variant: "accent", size: "lg", block: true })}
          data-testid="invitation-sign-up"
        >
          Criar conta
        </Link>
        <Link
          href="/entrar"
          className={buttonVariants({ variant: "outline", size: "lg", block: true })}
          data-testid="invitation-sign-in"
        >
          Já tenho conta
        </Link>
      </div>
    </section>
  );
}
