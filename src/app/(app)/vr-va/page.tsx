import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadBenefitsScreenFor } from "@/app/_server/benefits-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { recordTransactionAction } from "../actions";
import {
  panelRecordContextAction,
  recordOptionsAction,
  undoTransactionAction,
} from "../ledger-actions";
import {
  archiveBenefitAction,
  createBenefitAction,
  deleteRechargeAction,
  loadRechargesAction,
  loadUsageAction,
  rechargeAction,
  renameBenefitAction,
  restoreBenefitAction,
} from "./actions";
import { BenefitsScreen } from "./BenefitsScreen";

export const metadata: Metadata = { title: "VR/VA · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * R14 (intent 261206, U7: F1 to F7). One read on the server: her benefits with their balance and
 * the use of the current month, at the same time (Promise.all, NFR1.69). A read that fails shows
 * its own warning in the screen, the other one stays. The recharges open only when she asks. The
 * address carries no identifier (NFR7.10). While it loads, its own Suspense shows the title and 3
 * rows.
 */
export default async function BenefitsPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  return (
    <Suspense fallback={<BenefitsLoading />}>
      <BenefitsBody identity={identity} />
    </Suspense>
  );
}

function BenefitsLoading() {
  return (
    <div className="pt-6" data-testid="benefits-loading">
      <div className="flex items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="h-11 w-48 animate-pulse rounded bg-muted motion-reduce:animate-none"
        />
        <ThemeToggle />
      </div>
      <div className="pt-8">
        <LoadingRows rows={3} />
      </div>
    </div>
  );
}

async function BenefitsBody({ identity }: { identity: Identity }) {
  const { correlationId } = await requestMeta();
  const data = await orSessionEnded(loadBenefitsScreenFor(identity, { correlationId }));

  return (
    <BenefitsScreen
      data={data}
      createAction={createBenefitAction}
      renameAction={renameBenefitAction}
      archiveAction={archiveBenefitAction}
      restoreAction={restoreBenefitAction}
      rechargeAction={rechargeAction}
      deleteRechargeAction={deleteRechargeAction}
      loadRechargesAction={loadRechargesAction}
      loadUsageAction={loadUsageAction}
      record={{
        today: data.today,
        contextAction: panelRecordContextAction,
        recordOptionsAction,
        recordAction: recordTransactionAction,
        undoAction: undoTransactionAction,
      }}
    />
  );
}
