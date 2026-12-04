import type { Metadata } from "next";
import { requestRecovery } from "./actions";
import { RecoveryForm } from "./RecoveryForm";

export const metadata: Metadata = { title: "Recuperar senha · Orçabeto" };

/** T2 (F4): public, without session. */
export default function RecoveryPage() {
  return <RecoveryForm requestAction={requestRecovery} />;
}
