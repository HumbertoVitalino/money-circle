// The top of the signed-in screens (intent 261214, U4; FR6.1, FR4.3; mockups.md "Lançamentos"): the
// title of the screen, its only h1, in the hand-lettered title, with the theme button at the right
// on the same line. The four screens of an organizer (Lançamentos, Resumo, Divisão and Membros) add
// the way to the Perfil and, under the title, the organizer in a pill: the switcher, or only the
// name when there is nothing to switch.
import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { Icon } from "@/ui-kit/Icon/Icon";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export interface ScreenHeaderProps {
  title: string;
  /** The title takes the focus when the last item of a list leaves (Pendências). */
  titleRef?: Ref<HTMLHeadingElement>;
  /** True under "< Painel" or another way back, which already has the space above. */
  underBackLink?: boolean;
  /** More at the right of the theme button. */
  actions?: ReactNode;
  /** Under the title. */
  children?: ReactNode;
}

export function ScreenHeader({
  title,
  titleRef,
  underBackLink = false,
  actions,
  children,
}: ScreenHeaderProps) {
  return (
    <header className={underBackLink ? "pt-1" : "pt-6"}>
      <div className="flex items-center justify-between gap-4">
        <h1
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          className="min-w-0 type-title break-words outline-none"
          data-testid="screen-title"
        >
          {title}
        </h1>
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          {actions}
        </div>
      </div>
      {children}
    </header>
  );
}

export function OrganizerHeader({
  title,
  organizerName,
  switcher,
  underBackLink,
}: {
  title: string;
  organizerName: string;
  /** The OrganizerSwitcher; without it only the name shows. */
  switcher?: ReactNode;
  underBackLink?: boolean;
}) {
  return (
    <ScreenHeader
      title={title}
      underBackLink={underBackLink}
      actions={
        <Link
          href="/perfil"
          aria-label="Perfil"
          data-testid="profile-link"
          className="flex size-11 items-center justify-center rounded-full bg-card text-foreground hover:bg-muted"
        >
          <Icon name="profile" />
        </Link>
      }
    >
      <div className="flex pt-2">
        {switcher ?? (
          <p
            className="inline-flex min-h-11 max-w-full items-center rounded-full bg-muted px-4 type-label text-foreground"
            data-testid="organizer-name"
          >
            <span className="truncate">{organizerName}</span>
          </p>
        )}
      </div>
    </ScreenHeader>
  );
}
