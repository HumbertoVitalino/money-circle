import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  entriesMonthOf,
  loadIncomeSources,
  loadMonthEntries,
} from "@/app/_server/personal-income-use-cases";
import { loadStartingWealthFor } from "@/app/_server/personal-balance-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { setStartingWealthAction } from "../../balance-actions";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  addOneOffAction,
  changeIncomeSourceAction,
  createIncomeSourceAction,
  deleteIncomeSourceAction,
  endIncomeSourceAction,
  removeOneOffAction,
  saveMonthIncomeAction,
} from "./actions";
import { IncomeSourcesScreen } from "./IncomeSourcesScreen";
import { WealthSection } from "./WealthSection";

export const metadata: Metadata = { title: "Rendimentos · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * Perfil > Rendimentos (intent 261206, U1: R3, sources part; U2: the section "Entradas do mês",
 * R4 and R5). The month of the section comes from `?mes=AAAA-MM`, never in the future nor before
 * 2000-01 (BR5.1 of U2); the address carries no identifier (NFR7.6). A failure to load goes to
 * error.tsx. U4 (R3, F3): the "Patrimônio" section, whose failure stays inside it.
 */
export default async function IncomeSourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const { mes } = await searchParams;
  const now = new Date();
  const data = await orSessionEnded(loadIncomeSources(identity, now));
  if (!data.ok) throw new Error("income sources unavailable");
  const entries = await orSessionEnded(loadMonthEntries(identity, entriesMonthOf(mes, now), now));
  if (!entries.ok) throw new Error("month entries unavailable");
  // Intent 261206, U4 (R3): the starting wealth; a failed read stays inside its own section.
  const wealth = await orSessionEnded(loadStartingWealthFor(identity));

  return (
    <IncomeSourcesScreen
      data={data.value}
      entries={entries.value}
      createAction={createIncomeSourceAction}
      changeAction={changeIncomeSourceAction}
      endAction={endIncomeSourceAction}
      deleteAction={deleteIncomeSourceAction}
      saveMonthAction={saveMonthIncomeAction}
      addOneOffAction={addOneOffAction}
      removeOneOffAction={removeOneOffAction}
      wealth={
        <WealthSection
          wealth={wealth.ok ? wealth.value : null}
          failed={!wealth.ok}
          saveAction={setStartingWealthAction}
        />
      }
    />
  );
}
