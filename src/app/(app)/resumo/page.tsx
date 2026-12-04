import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadSummaryPage } from "@/app/_server/overview-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { createOrganizerAction, switchOrganizerAction } from "../organizer-actions";
import { monthOverviewAction, switcherBalancesAction } from "../overview-actions";
import { SwitchArea } from "../SwitchArea";
import { SummaryScreen } from "./SummaryScreen";

export const metadata: Metadata = { title: "Resumo · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * T7 (F2, F3): the summary of the current organizer, in the month of "?mes=YYYY-MM" or the
 * current one (BR19.6), read in one transaction (BR19.14, NFR1.18) and logged as overview.month.
 * A membership that ended meanwhile goes back home, like the Members tab.
 */
export default async function SummaryPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const [{ correlationId }, { mes }] = await Promise.all([requestMeta(), searchParams]);
  const summary = await orSessionEnded(
    loadSummaryPage(identity, { month: mes }, { correlationId }),
  );
  if (!summary.ok) redirect("/inicio");
  const data = summary.value;

  return (
    <SummaryScreen
      key={`${data.organizer.organizerId}:${data.month}`}
      initial={data}
      loadMonth={monthOverviewAction}
      switcher={
        <SwitchArea
          organizers={data.organizers}
          currentId={data.organizer.organizerId}
          switchAction={switchOrganizerAction}
          createAction={createOrganizerAction}
          balancesAction={switcherBalancesAction}
        />
      }
    />
  );
}
