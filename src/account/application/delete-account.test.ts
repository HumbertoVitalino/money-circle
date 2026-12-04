import { describe, expect, it, vi } from "vitest";
import { DELETION_REASONS } from "@/account/domain/account-deletion";
import { onAccountDeleted as deleteCards } from "@/account/application/on-account-deleted";
import { onAccountDeleted } from "@/organizers/application/on-account-deleted";
import type { DomainEventV1 } from "@/platform/events/events.v1";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { deleteAccount } from "./delete-account";

const PERSON = "8b1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const identity = { personId: PERSON, verifiedEmail: "caio@exemplo.com", displayName: "Caio" };
const NOW = new Date("2026-12-04T12:00:00.000Z");

async function setup() {
  const store = createInMemoryStore();
  store.now = () => NOW;
  await activateInMemory(store, identity);
  const repos = inMemoryRepositories(store, PERSON);
  const published: string[] = [];
  // The registered reactions of AccountDeleted, in the catalog order (contract 5).
  const publish = vi.fn(async (event: DomainEventV1) => {
    published.push(event.type);
    if (event.type !== "AccountDeleted") return;
    await onAccountDeleted(event, {
      organizers: repos.organizers,
      memberships: repos.memberships,
      invitations: repos.invitations,
      publish: async (next) => {
        published.push(next.type);
      },
    });
    await deleteCards(event, { cards: repos.cards });
  });
  return { store, repos, publish, published };
}

describe("deleteAccount (BR21.16–BR21.18)", () => {
  it("refuses without EXCLUIR, with no effect (BR21.16)", async () => {
    const { store, repos, publish } = await setup();
    const result = await deleteAccount(
      { confirmation: "excluir" },
      { personId: PERSON, deletion: repos.deletion, publish },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: DELETION_REASONS.confirmation },
    });
    expect(publish).not.toHaveBeenCalled();
    expect(store.profiles).toHaveLength(1);
  });

  it("publishes AccountDeleted, runs the reactions and deletes profile and acceptances", async () => {
    const { store, repos, publish, published } = await setup();
    const result = await deleteAccount(
      { confirmation: " EXCLUIR " },
      { personId: PERSON, deletion: repos.deletion, publish, now: () => NOW },
    );
    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(published[0]).toBe("AccountDeleted");
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "AccountDeleted", personId: PERSON }),
    );
    expect(store.profiles).toHaveLength(0);
    expect(store.acceptances).toHaveLength(0);
    expect(store.organizers).toHaveLength(0);
    expect(store.deletionLog).toEqual([{ personId: PERSON, deletedAt: NOW }]);
    expect(store.removedPeople).toEqual([PERSON]);
  });

  it("answers 'already deleted' without publishing when the row no longer exists (BR21.18)", async () => {
    const { repos, publish } = await setup();
    const deps = { personId: PERSON, deletion: repos.deletion, publish };
    await deleteAccount({ confirmation: "EXCLUIR" }, deps);
    publish.mockClear();
    const second = await deleteAccount({ confirmation: "EXCLUIR" }, deps);
    expect(second).toEqual({ ok: true, value: { deleted: false } });
    expect(publish).not.toHaveBeenCalled();
  });

  it("propagates a reaction failure before deleting anything (all or nothing)", async () => {
    const { store, repos } = await setup();
    const failing = vi.fn(async () => {
      throw new Error("reaction failed");
    });
    await expect(
      deleteAccount(
        { confirmation: "EXCLUIR" },
        { personId: PERSON, deletion: repos.deletion, publish: failing },
      ),
    ).rejects.toThrow("reaction failed");
    expect(store.profiles).toHaveLength(1);
    expect(store.removedPeople).toEqual([]);
  });

  it("is refused by the deletion function when AccountDeleted did not run its reaction", async () => {
    const { store, repos } = await setup();
    await expect(
      deleteAccount(
        { confirmation: "EXCLUIR" },
        { personId: PERSON, deletion: repos.deletion, publish: async () => {} },
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect(store.profiles).toHaveLength(1);
  });
});
