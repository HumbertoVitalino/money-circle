import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { createLedgerPort } from "./ledger-port";

const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const MARKET = "00000000-0000-4000-8000-000000000001";
const PET = "00000000-0000-4000-8000-000000000002";

async function setup() {
  const store = createInMemoryStore();
  await activateInMemory(store, {
    personId: ANA,
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  });
  const organizerId = store.organizers[0]!.id;
  const anaMembership = store.memberships[0]!.id;
  const ledgerFor = (personId: string) => {
    const repos = inMemoryRepositories(store, personId);
    const organizers = createOrganizersPort({
      personId,
      organizers: repos.organizers,
      memberships: repos.memberships,
      invitations: repos.invitations,
    });
    return createLedgerPort({ organizers, transactions: repos.transactions });
  };
  const add = (categoryId: string, authorMembershipId = anaMembership, occurredOn = "2026-11-01") =>
    store.transactions.push({
      transactionId: randomUUID(),
      organizerId,
      kind: "expense",
      amountCents: 100,
      categoryId,
      occurredOn,
      description: null,
      authorMembershipId,
      idempotencyKey: randomUUID(),
      createdAt: "2026-11-01T00:00:00.000Z",
      recurringSeriesId: null,
      occurrenceMonth: null,
      installmentPurchaseId: null,
      installmentNumber: null,
      installmentCount: null,
      ownership: null,
      ownerMembershipId: null,
      confirmationStatus: null,
      confirmationAnsweredAt: null,
      confirmationRevision: 0,
      ownerEnded: false,
      cardId: null,
      invoiceMonth: null,
      paidWithBenefit: null,
    });
  return { store, organizerId, ledgerFor, add };
}

describe("getCategoryUsage (BR7.2)", () => {
  it("counts the caller's own expense records over the whole history (intent 261206: no kind)", async () => {
    const { organizerId, ledgerFor, add } = await setup();
    add(MARKET);
    add(MARKET, undefined, "2020-01-31");
    add(PET);
    add(PET, randomUUID()); // another member's
    expect(await ledgerFor(ANA).getCategoryUsage(organizerId)).toEqual({
      ok: true,
      value: [
        { categoryId: MARKET, uses: 2 },
        { categoryId: PET, uses: 1 },
      ],
    });
  });

  it("answers NOT_FOUND to a non-member (BR8.1)", async () => {
    const { organizerId, ledgerFor, add } = await setup();
    add(MARKET);
    expect(await ledgerFor(BETO).getCategoryUsage(organizerId)).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "organizer.not_found" },
    });
  });
});
