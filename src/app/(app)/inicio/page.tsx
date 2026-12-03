import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadHomeFor } from "@/app/_server/overview-use-cases";
import { requestMeta } from "@/app/_server/request";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import {
  loadMoreTransactionsAction,
  recordTransactionAction,
  retryActivationAction,
} from "../actions";
import { recordOptionsAction, undoTransactionAction } from "../ledger-actions";
import { createOrganizerAction, switchOrganizerAction } from "../organizer-actions";
import { switcherBalancesAction } from "../overview-actions";
import { createCardAction } from "../perfil/cartoes/actions";
import { SwitchArea } from "../SwitchArea";
import { HomeScreen } from "./HomeScreen";
import { SpaceNotReady } from "./SpaceNotReady";

export const metadata: Metadata = { title: "Início · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * T3/T5, rendered on the server with the BalanceCard and the first page of the month (NFR1.1,
 * F5 of U1, F1 of U5), in one round trip (BR19.14). U5: the month of "?mes=YYYY-MM" (BR19.6).
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  const now = new Date();
  const [{ correlationId }, { mes }] = await Promise.all([requestMeta(), searchParams]);
  const home = await loadHomeFor(identity.personId, { month: mes }, { now, correlationId });
  if (!home.ok) return <SpaceNotReady retryAction={retryActivationAction} />;
  const { organizer } = home.value;

  return (
    <HomeScreen
      // A new organizer or another month starts a new list (BR9.3, BR19.6).
      key={`${organizer.organizerId}:${home.value.month}`}
      data={home.value}
      today={civilDateInSaoPaulo(now)}
      switcher={
        <SwitchArea
          organizers={home.value.organizers ?? [organizer]}
          currentId={organizer.organizerId}
          switchAction={switchOrganizerAction}
          createAction={createOrganizerAction}
          balancesAction={switcherBalancesAction}
        />
      }
      recordAction={recordTransactionAction}
      loadMoreAction={loadMoreTransactionsAction}
      undoAction={undoTransactionAction}
      recordOptionsAction={recordOptionsAction}
      createCardAction={createCardAction}
    />
  );
}
