import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requestMeta } from "@/app/_server/request";
import { loadSavingsScreenFor } from "@/app/_server/savings-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import {
  archiveBoxAction,
  createBoxAction,
  deleteMovementAction,
  investAction,
  loadMovementsAction,
  redeemAction,
  renameBoxAction,
  restoreBoxAction,
  updateBoxValueAction,
} from "./actions";
import { SavingsScreen } from "./SavingsScreen";

export const metadata: Metadata = { title: "Investimentos · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * R13 (intent 261206, U6: F1 to F7). One read on the server: the boxes and their total, and the
 * balance and the total wealth of the current month, at the same time (NFR1.61). A read that
 * fails shows its own warning in the screen, the other one stays (F1.6). The address carries no
 * identifier (NFR7.10). While it loads, its own Suspense shows the title and 3 rows.
 */
export default async function SavingsPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  return (
    <Suspense fallback={<SavingsLoading />}>
      <SavingsBody identity={identity} />
    </Suspense>
  );
}

function SavingsLoading() {
  return (
    <div className="pt-6" data-testid="savings-loading">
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

async function SavingsBody({ identity }: { identity: Identity }) {
  const { correlationId } = await requestMeta();
  const data = await orSessionEnded(loadSavingsScreenFor(identity, { correlationId }));

  return (
    <SavingsScreen
      data={data}
      createAction={createBoxAction}
      renameAction={renameBoxAction}
      updateValueAction={updateBoxValueAction}
      archiveAction={archiveBoxAction}
      restoreAction={restoreBoxAction}
      investAction={investAction}
      redeemAction={redeemAction}
      deleteMovementAction={deleteMovementAction}
      loadMovementsAction={loadMovementsAction}
    />
  );
}
