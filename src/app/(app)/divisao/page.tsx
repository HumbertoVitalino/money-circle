import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadSplitPage } from "@/app/_server/income-split-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { createOrganizerAction, switchOrganizerAction } from "../organizer-actions";
import { switcherBalancesAction } from "../overview-actions";
import {
  chooseVisibilityAction,
  giveConsentAction,
  splitMonthAction,
  withdrawConsentAction,
} from "../split-actions";
import { SwitchArea } from "../SwitchArea";
import { SplitScreen } from "./SplitScreen";

export const metadata: Metadata = { title: "Divisão · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * T8 (F2; R8 of intent 261206 U1, where the income comes from the profile and this screen gives
 * the consent): the Divisão of the current organizer, in the month of "?mes=YYYY-MM" or the current one
 * (BR19.6), read in one transaction (NFR1.21) and logged as split.view. Only in a shared organizer
 * with 2 or more active members (BR20.1): elsewhere, or after the membership ended, the person goes
 * back home, like the Members tab.
 */
export default async function SplitPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const [{ correlationId }, { mes }] = await Promise.all([requestMeta(), searchParams]);
  const split = await orSessionEnded(loadSplitPage(identity, { month: mes }, { correlationId }));
  if (!split.ok) redirect("/inicio");
  const data = split.value;

  return (
    <SplitScreen
      key={`${data.organizer.organizerId}:${data.view.month}`}
      initial={data}
      loadMonth={splitMonthAction}
      giveConsent={giveConsentAction}
      chooseVisibility={chooseVisibilityAction}
      withdrawConsent={withdrawConsentAction}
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
