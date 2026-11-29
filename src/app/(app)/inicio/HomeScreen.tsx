"use client";

// Home of the organizer (T3/T5): the organizer name and Perfil at the top, the tabs (only
// "Lançamentos" in U1), the month list and the floating (+) that opens the quick record (T4).
// The quick record code is loaded after the first paint, outside the first-render path
// (performance-design NFR1.1, NFR1.2).
import { Plus, User } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeData, TransactionItem, TransactionPage } from "@/app/_server/use-cases";
import { visibleTabs } from "@/ui-kit/extension-registry";
import { Button } from "@/ui-kit/Button/Button";
import type { QuickAddInput, QuickAddProps, QuickAddResult } from "@/ui-kit/QuickAdd/QuickAdd";
import { Toast } from "@/ui-kit/Toast/Toast";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES } from "../messages";
import { TransactionList } from "./TransactionList";

const loadQuickAdd = () => import("@/ui-kit/QuickAdd/QuickAdd");
const QuickAdd = dynamic(() => loadQuickAdd().then((module) => module.QuickAdd), {
  ssr: false,
}) as <T>(props: QuickAddProps<T>) => React.ReactElement | null;

export interface HomeScreenProps {
  data: HomeData;
  today: string;
  recordAction: (input: QuickAddInput) => Promise<ActionResult<TransactionItem>>;
  loadMoreAction: (input: {
    organizerId: string;
    month: string;
    cursor: string;
  }) => Promise<ActionResult<TransactionPage>>;
}

export function HomeScreen({ data, today, recordAction, loadMoreAction }: HomeScreenProps) {
  const [items, setItems] = useState(data.page.items);
  const [cursor, setCursor] = useState(data.page.nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  // Prefetch the quick record once the home has painted (NFR1.2).
  useEffect(() => {
    const timer = setTimeout(() => void loadQuickAdd(), 0);
    return () => clearTimeout(timer);
  }, []);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const result = await loadMoreAction({
        organizerId: data.organizer.organizerId,
        month: data.month,
        cursor,
      });
      if (result.ok) {
        setItems((current) => [...current, ...result.value.items]);
        setCursor(result.value.nextCursor);
      } else {
        setLoadError(true);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, loadingMore, loadMoreAction, data.organizer.organizerId, data.month]);

  const record = useCallback(
    async (input: QuickAddInput): Promise<QuickAddResult<TransactionItem>> => {
      const result = await recordAction(input);
      return result.ok
        ? result
        : {
            ok: false,
            message: result.message,
            reason: result.reason,
            correlationId: result.correlationId,
          };
    },
    [recordAction],
  );

  const tabs = visibleTabs({
    organizerKind: data.organizer.kind,
    activeMemberCount: data.organizer.activeMemberCount,
  });

  return (
    <>
      <header className="flex items-center justify-between pt-6">
        <h1
          className="font-display text-[40px] leading-[46px] font-semibold tracking-tight"
          data-testid="organizer-name"
        >
          {data.organizer.name}
        </h1>
        <Link
          href="/perfil"
          aria-label="Perfil"
          data-testid="profile-link"
          className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
        >
          <User aria-hidden="true" className="size-5" />
        </Link>
      </header>

      <nav aria-label="Seções do organizador" className="mt-4 border-b border-border">
        <ul className="flex gap-6">
          {tabs.map((tab, index) => (
            <li key={tab.id}>
              <span
                aria-current={index === 0 ? "page" : undefined}
                data-testid={`tab-${tab.id}`}
                className="inline-block border-b-2 border-primary pb-2 text-[13px] font-medium text-foreground"
              >
                {tab.label}
              </span>
            </li>
          ))}
        </ul>
      </nav>

      <main className="flex-1">
        <h2
          className="pt-6 font-display text-[28px] leading-[34px] font-medium"
          data-testid="month-title"
        >
          {monthTitle(data.month)}
        </h2>
        <TransactionList
          items={items}
          today={today}
          hasMore={cursor !== null}
          loadingMore={loadingMore}
          loadError={loadError}
          onLoadMore={() => void loadMore()}
        />
      </main>

      <div className="fixed inset-x-0 bottom-6 z-30 mx-auto flex w-full max-w-[480px] justify-end px-6">
        <Button
          ref={fabRef}
          size="fab"
          aria-label="Registrar lançamento"
          data-testid="fab-add"
          onClick={() => setOpen(true)}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>

      <QuickAdd<TransactionItem>
        open={open}
        onOpenChange={setOpen}
        organizerId={data.organizer.organizerId}
        organizerName={data.organizer.name}
        categories={data.categories.map((c) => ({ categoryId: c.categoryId, name: c.name }))}
        record={record}
        returnFocusTo={fabRef}
        onRecorded={(item) => {
          setItems((current) => [item, ...current]);
          setToast(APP_MESSAGES.recorded);
          // The page brings the categories ordered by use (BR7.1): read them again for the
          // next opening. The list above keeps its own state.
          router.refresh();
        }}
      />
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
