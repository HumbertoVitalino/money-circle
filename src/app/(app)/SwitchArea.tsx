"use client";

// SwitchArea (U3): the OrganizerSwitcher bound to its Server Actions. After a switch or a new
// organizer, the home of the now current organizer is read again (BR9.3, NFR1.9); after a new one it
// opens offering to invite (intent 261220, FR2.3). U5 (F4): the
// balance slot of contract 8, bound to the balances action; a failed answer becomes an error the
// switcher swallows, so it keeps working without balances (NFR9.23).
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import type { OrganizerSwitcherBalanceSlotV1 } from "@/ui-kit/contracts/extension-points.v1";
import {
  OrganizerSwitcher,
  type SwitcherAnswer,
  type SwitcherOrganizer,
} from "@/ui-kit/OrganizerSwitcher/OrganizerSwitcher";
import type { ActionResult } from "./app-handlers";

export type BalancesAction = (input: {
  organizerIds: string[];
}) => Promise<ActionResult<{ organizerId: string; expenseCents: number }[]>>;

function answerOf<T>(result: ActionResult<T>): SwitcherAnswer {
  if (result.ok) return { ok: true };
  return {
    ok: false,
    message: result.correlationId
      ? `${result.message} Código: ${result.correlationId}`
      : result.message,
  };
}

/**
 * F4: OrganizerSwitcherBalanceSlotV1 over the balances action (cents by organizer id). Intent
 * 261206, U4 (BR7.3): the cents are each organizer's expenses of the month.
 */
export function balanceSlotOf(action: BalancesAction): OrganizerSwitcherBalanceSlotV1 {
  return {
    async getBalances(organizerIds) {
      const result = await action({ organizerIds });
      if (!result.ok) throw new Error(`balances unavailable: ${result.kind}`);
      return new Map(result.value.map((b) => [b.organizerId, b.expenseCents]));
    },
  };
}

export function SwitchArea({
  organizers,
  currentId,
  switchAction,
  createAction,
  balancesAction,
}: {
  organizers: SwitcherOrganizer[];
  currentId: string;
  switchAction: (input: { organizerId: string }) => Promise<ActionResult<void>>;
  createAction: (input: { name: string }) => Promise<ActionResult<OrganizerCreated>>;
  /** U5: the balances of the month in the list (F4). */
  balancesAction?: BalancesAction;
}) {
  const router = useRouter();
  const balanceSlot = useMemo(
    () => (balancesAction ? balanceSlotOf(balancesAction) : undefined),
    [balancesAction],
  );
  return (
    <OrganizerSwitcher
      organizers={organizers}
      currentId={currentId}
      onSwitch={async (organizerId) => answerOf(await switchAction({ organizerId }))}
      onCreate={async (name) => answerOf(await createAction({ name }))}
      onChanged={() => {
        router.push("/inicio");
        router.refresh();
      }}
      // The action already dropped the rendered pages, so this reads the new organizer.
      onCreated={() => router.push("/inicio?convidar=1")}
      balanceSlot={balanceSlot}
    />
  );
}
