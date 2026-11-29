import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requestMeta } from "@/app/_server/request";
import { loadHome } from "@/app/_server/use-cases";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import {
  loadMoreTransactionsAction,
  recordTransactionAction,
  retryActivationAction,
} from "../actions";
import { HomeScreen } from "./HomeScreen";
import { SpaceNotReady } from "./SpaceNotReady";

export const metadata: Metadata = { title: "Início · Orçabeto" };
export const dynamic = "force-dynamic";

/** T3/T5, rendered on the server with the first page of the month (NFR1.1, F5). */
export default async function HomePage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  const now = new Date();
  const { correlationId } = await requestMeta();
  const home = await loadHome(identity.personId, now, { correlationId });
  if (!home.ok) return <SpaceNotReady retryAction={retryActivationAction} />;

  return (
    <HomeScreen
      data={home.value}
      today={civilDateInSaoPaulo(now)}
      recordAction={recordTransactionAction}
      loadMoreAction={loadMoreTransactionsAction}
    />
  );
}
