"use client";

// Work 261209-usability-quick-wins (FR2, NFR1): the fixed bottom navigation bar of the main
// screens, with Painel, Lançamentos, Cartões and Perfil. The destination of the current screen
// carries aria-current="page" and the marked style. It sits under the sheets (z-40 and above) and
// over the page (z-30), with the safe area of the phone below it; the (+), the toast and the
// fixed footers keep clear of it through `--bottom-nav-offset` (src/app/globals.css). The detail
// of a transaction has its own "Voltar" and no bar (FR2.3).
import { CreditCard, LayoutDashboard, type LucideIcon, ReceiptText, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  currentDestinationOf,
  DESTINATIONS,
  type DestinationId,
  showsBottomNav,
} from "./destinations";

const ICONS: Record<DestinationId, LucideIcon> = {
  painel: LayoutDashboard,
  lancamentos: ReceiptText,
  cartoes: CreditCard,
  perfil: User,
};

export function BottomNav() {
  const pathname = usePathname() ?? "";
  if (!showsBottomNav(pathname)) return null;
  const current = currentDestinationOf(pathname);
  return (
    <nav
      aria-label="Navegação principal"
      data-testid="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 w-full max-w-[480px] grid-cols-4">
        {DESTINATIONS.map((destination) => {
          const Icon = ICONS[destination.id];
          const marked = destination.id === current;
          return (
            <li key={destination.id} className="flex">
              <Link
                href={destination.href}
                aria-current={marked ? "page" : undefined}
                data-testid={`bottom-nav-${destination.id}`}
                className={cn(
                  "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] leading-4 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  marked
                    ? "font-semibold text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-5" strokeWidth={marked ? 2.4 : 2} />
                {destination.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
