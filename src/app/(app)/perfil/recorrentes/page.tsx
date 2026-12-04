import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadRecurringFor } from "@/app/_server/ledger-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { monthOf } from "@/shared-kernel/month-ref";
import { endSeriesAction } from "../../ledger-actions";
import { RecurringScreen } from "./RecurringScreen";

export const metadata: Metadata = { title: "Lançamentos recorrentes · Orçabeto" };
export const dynamic = "force-dynamic";

/** T11: the active series of the current organizer. The address carries no identifier (NFR7.10). */
export default async function RecurringPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const data = await orSessionEnded(loadRecurringFor(identity));
  // No space yet: the home explains it and offers to try again (F2.5 of U1).
  if (!data.ok) redirect("/inicio");

  return (
    <RecurringScreen
      organizerId={data.value.organizerId}
      organizerName={data.value.organizerName}
      currentMonth={monthOf(new Date())}
      items={data.value.items}
      endAction={endSeriesAction}
    />
  );
}
