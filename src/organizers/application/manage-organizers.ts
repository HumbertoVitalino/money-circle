// Organizers application: create, switch and delete an organizer (F1, F2, F8; BR9.1–BR9.4,
// BR12.1). Each use case runs in one person transaction with its events (NFR9.11, NFR9.12).
import { checkPermission } from "@/organizers/domain/membership";
import { validateOrganizerName } from "@/organizers/domain/organizer-name";
import { createEvent } from "@/platform/events/events.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok } from "@/shared-kernel/result";
import { returnToPersonal, type RunInScope } from "./scope";

export interface OrganizerCreated {
  organizerId: string;
  name: string;
}

/**
 * F1, BR9.1: a shared organizer with the caller as owner, made the current one. OrganizerCreated
 * is published in the same transaction, so a failure of Categories undoes it all (NFR9.11).
 */
export async function createOrganizer(
  input: { name: string },
  deps: { run: RunInScope; now?: () => Date },
): Promise<Result<OrganizerCreated>> {
  const name = validateOrganizerName(input.name);
  if (!name.ok) return name;
  return deps.run(async (scope) => {
    const organizerId = await scope.organizers.createShared(name.value);
    await scope.publish(createEvent("OrganizerCreated", { organizerId, kind: "shared" }, deps.now));
    return ok({ organizerId, name: name.value });
  });
}

/** F2, BR9.3: the chosen organizer becomes the one of the home and the quick record. */
export function switchOrganizer(
  input: { organizerId: string },
  deps: { run: RunInScope },
): Promise<Result<void>> {
  return deps.run((scope) => scope.port.setLastUsedOrganizer(input.organizerId));
}

/**
 * F8, BR12.1: the owner deletes a shared organizer. In this order, in one transaction:
 * OrganizerDeleted while she is still the active owner (Categories, U2, requires it; Ledger and
 * IncomeSplit clean up when they exist), then the invitations, memberships and the organizer.
 * Repeating it finds no membership and answers NOT_FOUND, without error (NFR9.12).
 */
export async function deleteOrganizer(
  input: { organizerId: string },
  deps: { run: RunInScope; now?: () => Date },
): Promise<Result<{ organizerId: string }>> {
  return deps.run(async (scope) => {
    const caller = await scope.port.requireActiveMembership(input.organizerId);
    if (!caller.ok) return caller;
    const allowed = checkPermission(caller.value, "delete");
    if (!allowed.ok) return allowed;
    await scope.publish(
      createEvent(
        "OrganizerDeleted",
        { organizerId: input.organizerId, reason: "deleted-by-owner" },
        deps.now,
      ),
    );
    await scope.organizers.deleteShared(input.organizerId);
    await returnToPersonal(scope);
    return ok({ organizerId: input.organizerId });
  });
}
