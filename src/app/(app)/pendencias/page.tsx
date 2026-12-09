import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadPendingFor } from "@/app/_server/personal-balance-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  confirmExpenseAction,
  decideRefusedAction,
  deletePurchaseAction,
  deleteTransactionAction,
  refuseExpenseAction,
} from "../ledger-actions";
import { answerCardInviteAction } from "../cartoes/actions";
import { switchOrganizerAction } from "../organizer-actions";
import { PendingScreen } from "./PendingScreen";

export const metadata: Metadata = { title: "Pendências · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * Intent 261206, U4 (R7, F8): what waits for the person, from every organizer, read in one
 * transaction (BR6.1 to BR6.3). A failure to load goes to error.tsx, with [Tentar de novo].
 */
export default async function PendingPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const { correlationId } = await requestMeta();
  const data = await orSessionEnded(loadPendingFor(identity, { correlationId }));
  if (!data.ok) throw new Error("pending unavailable");
  return (
    <PendingScreen
      data={data.value}
      confirmAction={confirmExpenseAction}
      refuseAction={refuseExpenseAction}
      decideRefusedAction={decideRefusedAction}
      deleteAction={deleteTransactionAction}
      deletePurchaseAction={deletePurchaseAction}
      switchAction={switchOrganizerAction}
      answerCardInviteAction={answerCardInviteAction}
    />
  );
}
