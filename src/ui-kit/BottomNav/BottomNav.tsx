"use client";

// Work 261209-usability-quick-wins (FR2, NFR1): the fixed bottom navigation bar of the main
// screens, with Painel, Lançamentos, Cartões and Perfil. The destination of the current screen
// carries aria-current="page" and the marked style: since intent 261214 (FR6.1), the pill behind
// its icon and the label in bold, with the icons of the brand. It sits under the sheets (z-40 and
// above) and over the page (z-30), with the safe area of the phone below it; the (+), the toast
// and the fixed footers keep clear of it through `--bottom-nav-offset` (src/app/globals.css). The
// detail of a transaction has its own "Voltar" and no bar (FR2.3).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Icon } from "@/ui-kit/Icon/Icon";
import type { IconName } from "@/ui-kit/Icon/icon-paths";
import {
  currentDestinationOf,
  DESTINATIONS,
  type DestinationId,
  showsBottomNav,
} from "./destinations";

const DESTINATION_ICONS: Record<DestinationId, IconName> = {
  painel: "dashboard",
  lancamentos: "transactions",
  cartoes: "cards",
  perfil: "profile",
};

export function BottomNav() {
  const pathname = usePathname() ?? "";
  if (!showsBottomNav(pathname)) return null;
  const current = currentDestinationOf(pathname);
  return (
    <nav
      aria-label="Navegação principal"
      data-testid="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-30 bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 w-full max-w-[480px] grid-cols-4">
        {DESTINATIONS.map((destination) => {
          const marked = destination.id === current;
          return (
            <li key={destination.id} className="flex">
              <Link
                href={destination.href}
                aria-current={marked ? "page" : undefined}
                data-testid={`bottom-nav-${destination.id}`}
                className={cn(
                  "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-field text-[11.5px] leading-4 focus-visible:-outline-offset-3",
                  marked
                    ? "font-bold text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid h-7 w-13 place-items-center rounded-full",
                    marked && "bg-secondary",
                  )}
                >
                  <Icon name={DESTINATION_ICONS[destination.id]} className="size-[22px]" />
                </span>
                {destination.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
