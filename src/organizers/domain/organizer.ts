// Organizers domain: the personal space and the default organizer of the quick record.

/** Name of the personal organizer created on activation (BR2.1). Not renamed in U1 (BR2.3). */
export const PERSONAL_ORGANIZER_NAME = "Pessoal";

export interface MembershipUsage {
  organizerId: string;
  organizerKind: "personal" | "shared";
  lastUsedAt: Date | null;
}

/**
 * BR2.4: the organizer with the most recent lastUsedAt among the active memberships; when none
 * was used yet, the personal organizer. Null when the person has no active membership.
 */
export function pickLastUsedOrganizer(usages: readonly MembershipUsage[]): string | null {
  let best: MembershipUsage | null = null;
  for (const usage of usages) {
    if (usage.lastUsedAt === null) continue;
    if (!best || (best.lastUsedAt as Date).getTime() < usage.lastUsedAt.getTime()) best = usage;
  }
  if (best) return best.organizerId;
  return usages.find((usage) => usage.organizerKind === "personal")?.organizerId ?? null;
}

/** BR9.2: the personal organizer first, then the shared ones by name. */
export function sortForSwitcher<T extends { name: string; kind: "personal" | "shared" }>(
  organizers: readonly T[],
): T[] {
  return [...organizers].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "personal" ? -1 : 1;
    return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
  });
}
