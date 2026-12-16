// Intent 261206, U4 (R8, R6, R7): "< Painel" above the organizer's screens and the panel's own
// screens, back to the panel. Intent 261214, U4 (FR6.1): a text action in the dark apricot, 44 px
// tall, with the brand's own arrow; the invoice goes back to "Cartões" with the same link.
import Link from "next/link";
import { Icon } from "@/ui-kit/Icon/Icon";

export function BackLink({
  href,
  label,
  testId,
  ariaLabel,
}: {
  href: string;
  label: string;
  testId: string;
  /** When the visible text alone does not say where it goes (the name of an organizer). */
  ariaLabel?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      data-testid={testId}
      className="mt-3 -ml-1 inline-flex min-h-11 items-center gap-1 self-start pr-2 text-sm font-bold text-accent-ink underline-offset-4 hover:underline"
    >
      <Icon name="back" className="size-4" />
      {label}
    </Link>
  );
}

export function PanelLink({ href = "/painel" }: { href?: string }) {
  return <BackLink href={href} label="Painel" testId="panel-link" />;
}
