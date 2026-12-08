import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentMonth, loadMonthExpensesFor } from "@/app/_server/personal-balance-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import { panelMonthOf } from "../panel-month";
import { MonthExpensesScreen } from "./MonthExpensesScreen";

export const metadata: Metadata = { title: "Gastos do mês · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * Intent 261206, U4 (R6, F7): every expense of the panel's month with what counts for the person
 * (BR5.4); the filters and the footer run on the screen over the lines read here (BR5.5). A
 * failure to load goes to error.tsx, with [Tentar de novo].
 */
export default async function MonthExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const now = new Date();
  const [{ correlationId }, { mes }] = await Promise.all([requestMeta(), searchParams]);
  const current = currentMonth(now);
  const month = panelMonthOf(mes, current);
  const lines = await orSessionEnded(
    loadMonthExpensesFor(identity, month, { correlationId, block: false }),
  );
  if (!lines.ok) throw new Error("month expenses unavailable");
  return (
    <MonthExpensesScreen
      key={month}
      lines={lines.value}
      month={month}
      currentMonth={current}
      today={civilDateInSaoPaulo(now)}
    />
  );
}
