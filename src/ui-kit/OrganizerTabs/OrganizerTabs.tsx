// The tabs of an organizer (T5, contract 8), below the switcher: the current one is marked and
// the others are links to their screen. Each Unit registers its own tab. U5 (F3): the month
// chosen in the navigation goes along to Lançamentos and Resumo, which share it (BR19.6).
import Link from "next/link";
import { visibleTabs } from "@/ui-kit/extension-registry";

/** The tabs that show a month: the list (T5), the summary (T7) and, since U6, the split (T8). */
const MONTH_TABS = new Set(["transactions", "summary", "split"]);

export function OrganizerTabs({
  current,
  organizerKind,
  activeMemberCount,
  month,
}: {
  current: string;
  organizerKind: "personal" | "shared";
  activeMemberCount: number;
  /** U5: a month other than the current one, kept as "?mes=YYYY-MM" in the month tabs. */
  month?: string | null;
}) {
  const tabs = visibleTabs({ organizerKind, activeMemberCount });
  return (
    <nav aria-label="Seções do organizador" className="mt-4 border-b border-border">
      <ul className="flex gap-6">
        {tabs.map((tab) => {
          const isCurrent = tab.id === current;
          const className = `inline-block border-b-2 pb-2 text-[13px] font-medium ${
            isCurrent
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`;
          return (
            <li key={tab.id}>
              {isCurrent || !tab.href ? (
                <span
                  aria-current={isCurrent ? "page" : undefined}
                  data-testid={`tab-${tab.id}`}
                  className={className}
                >
                  {tab.label}
                </span>
              ) : (
                <Link
                  href={month && MONTH_TABS.has(tab.id) ? `${tab.href}?mes=${month}` : tab.href}
                  data-testid={`tab-${tab.id}`}
                  className={className}
                >
                  {tab.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
