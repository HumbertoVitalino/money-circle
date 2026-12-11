// The summary and the switcher, server side (U5): the month chosen in the navigation of /resumo
// and the balances of the switcher. Each one checks the origin and the session first, validates
// its input with a schema at the boundary and is logged and measured with its own code
// (overview.month, overview.balances), never with an amount, a name or an id (NFR7.12, NFR13.12).
import { z } from "zod";
import {
  loadSummaryFor,
  loadSwitcherBalancesFor,
  OVERVIEW_ROUTES,
  type SummaryData,
  withOrganizerTop,
} from "@/app/_server/overview-use-cases";
import { type ActionResult, type AppDeps, fromResult, guarded } from "./app-handlers";
import { recordMessage } from "./messages";

const monthInput = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });
// The switcher lists at most the person's organizers; the ids are checked again by the port.
const balancesInput = z.object({ organizerIds: z.array(z.uuid()).max(200) });

const invalidInput = {
  ok: false,
  kind: "validation",
  reason: "input",
  message: recordMessage("input"),
} as const;

/** F2, F3: the summary of another month, or "Tentar de novo" (NFR9.22). */
export function handleMonthOverview(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<SummaryData>> {
  return guarded(OVERVIEW_ROUTES.month, deps, async (identity) => {
    const parsed = monthInput.safeParse(raw);
    if (!parsed.success) return invalidInput;
    const options = { correlationId: deps.meta.correlationId };
    // Intent 261206, U4 (F9): the top of the organizer follows the month chosen.
    return fromResult(
      await withOrganizerTop(
        identity,
        await loadSummaryFor(identity, parsed.data, options),
        options,
      ),
    );
  });
}

/** F4: the balances of the switcher's organizers (OrganizerSwitcherBalanceSlotV1). */
export function handleSwitcherBalances(
  raw: unknown,
  deps: AppDeps,
): Promise<ActionResult<{ organizerId: string; expenseCents: number }[]>> {
  return guarded(OVERVIEW_ROUTES.balances, deps, async (identity) => {
    const parsed = balancesInput.safeParse(raw);
    if (!parsed.success) return invalidInput;
    return fromResult(
      await loadSwitcherBalancesFor(identity, parsed.data, {
        correlationId: deps.meta.correlationId,
      }),
    );
  });
}
