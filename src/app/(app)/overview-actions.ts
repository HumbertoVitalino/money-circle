"use server";

// Server Actions of the summary and the switcher (U5). Thin wrappers over overview-handlers.ts
// with the request facts and the validated identity of the session cookies. The month and the
// ids travel in the body of the action, never in a log (NFR7.12).
import type { SummaryData } from "@/app/_server/overview-use-cases";
import { requestMeta } from "@/app/_server/request";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import { handleMonthOverview, handleSwitcherBalances } from "./overview-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** F3: "<" and ">" of the summary, and its "Tentar de novo". */
export async function monthOverviewAction(input: {
  month: string;
}): Promise<ActionResult<SummaryData>> {
  return handleMonthOverview(input, await deps());
}

/** F4: OrganizerSwitcherBalanceSlotV1.getBalances. */
export async function switcherBalancesAction(input: {
  organizerIds: string[];
}): Promise<ActionResult<{ organizerId: string; balanceCents: number }[]>> {
  return handleSwitcherBalances(input, await deps());
}
