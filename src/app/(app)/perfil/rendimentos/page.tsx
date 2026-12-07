import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadIncomeSources } from "@/app/_server/personal-income-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  changeIncomeSourceAction,
  createIncomeSourceAction,
  deleteIncomeSourceAction,
  endIncomeSourceAction,
} from "./actions";
import { IncomeSourcesScreen } from "./IncomeSourcesScreen";

export const metadata: Metadata = { title: "Rendimentos · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * Perfil > Rendimentos (intent 261206, U1: R3, sources part): the person's own income. The
 * address carries no identifier (NFR7.6); a failure to load goes to error.tsx.
 */
export default async function IncomeSourcesPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const data = await orSessionEnded(loadIncomeSources(identity));
  if (!data.ok) throw new Error("income sources unavailable");

  return (
    <IncomeSourcesScreen
      data={data.value}
      createAction={createIncomeSourceAction}
      changeAction={changeIncomeSourceAction}
      endAction={endIncomeSourceAction}
      deleteAction={deleteIncomeSourceAction}
    />
  );
}
