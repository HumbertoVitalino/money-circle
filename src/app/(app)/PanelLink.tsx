// Intent 261206, U4 (R8, R6, R7): "< Painel" above the organizer's screens and the panel's own
// screens, back to the panel.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function PanelLink({ href = "/painel" }: { href?: string }) {
  return (
    <Link
      href={href}
      data-testid="panel-link"
      className="inline-flex items-center gap-1 self-start pt-6 text-sm font-medium text-primary hover:underline"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      Painel
    </Link>
  );
}
