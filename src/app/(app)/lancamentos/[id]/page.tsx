import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loadEditFor } from "@/app/_server/ledger-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import {
  changeOwnershipAction,
  confirmExpenseAction,
  decideRefusedAction,
  deletePurchaseAction,
  deleteTransactionAction,
  editPurchaseAction,
  editTransactionAction,
  refuseExpenseAction,
} from "../../ledger-actions";
import { EditScreen } from "./EditScreen";

export const metadata: Metadata = { title: "Editar lançamento · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * T6: the transaction of the address, opened in whichever organizer of the person it is. The
 * address carries only its opaque id (NFR7.10); a transaction of someone else is not found.
 */
export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const { id } = await params;
  const data = await orSessionEnded(loadEditFor(identity, { transactionId: id }));
  if (!data.ok) notFound();

  return (
    <EditScreen
      data={data.value}
      today={civilDateInSaoPaulo(new Date())}
      editAction={editTransactionAction}
      editPurchaseAction={editPurchaseAction}
      ownershipAction={changeOwnershipAction}
      confirmAction={confirmExpenseAction}
      refuseAction={refuseExpenseAction}
      decideRefusedAction={decideRefusedAction}
      deleteAction={deleteTransactionAction}
      deletePurchaseAction={deletePurchaseAction}
    />
  );
}
