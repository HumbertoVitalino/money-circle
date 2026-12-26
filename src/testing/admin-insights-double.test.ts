import { describe, expect, it } from "vitest";
import type { TransactionRecord } from "@/ledger/infrastructure/transaction-repository";
import { InvalidSeriesDaysError } from "@/admin-insights/infrastructure/admin-insights-repository";
import { createInMemoryStore, inMemoryAdminInsights, type InMemoryStore } from "./in-memory";

// Intent 261213: the in-memory double of app.admin_overview and app.admin_series follows the
// functions of the migration (team rule: the doubles follow every new SQL function).

const NOW = new Date("2026-12-13T15:00:00Z"); // 12:00 in Brasília
const YESTERDAY = new Date("2026-12-12T15:00:00Z");
const ADMIN = "00000000-0000-4000-8000-000000000001";
const ANA = "00000000-0000-4000-8000-000000000002";
const BIA = "00000000-0000-4000-8000-000000000003";

function transaction(values: Partial<TransactionRecord>): TransactionRecord {
  return {
    transactionId: crypto.randomUUID(),
    organizerId: "org-ana",
    kind: "expense",
    amountCents: 1000,
    categoryId: "cat",
    occurredOn: "2026-12-12",
    description: null,
    authorMembershipId: "m-ana",
    idempotencyKey: crypto.randomUUID(),
    createdAt: YESTERDAY.toISOString(),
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
    ...values,
  };
}

function seeded(): InMemoryStore {
  const store = createInMemoryStore();
  store.now = () => NOW;
  store.admins.push(ADMIN);
  for (const [personId, activatedAt] of [
    [ANA, YESTERDAY],
    [BIA, null],
  ] as const) {
    store.profiles.push({
      personId,
      displayName: "Pessoa",
      email: `${personId}@teste.local`,
      activatedAt,
      createdAt: YESTERDAY,
    });
  }
  store.acceptances.push(
    {
      acceptanceId: "a1",
      personId: ANA,
      policyVersion: "v",
      termsVersion: "v",
      acceptedAt: YESTERDAY,
      channel: "signup-form",
    },
    {
      acceptanceId: "a2",
      personId: BIA,
      policyVersion: "v",
      termsVersion: "v",
      acceptedAt: new Date("2026-11-01T12:00:00Z"),
      channel: "before-you-start",
    },
  );
  store.organizers.push(
    { id: "org-ana", name: "Pessoal", kind: "personal", personalOwnerId: ANA },
    { id: "casa", name: "Casa", kind: "shared", personalOwnerId: null, createdAt: YESTERDAY },
  );
  store.memberships.push(
    {
      id: "m-ana",
      organizerId: "org-ana",
      personId: ANA,
      role: "owner",
      status: "active",
      joinedAt: YESTERDAY,
      lastUsedAt: null,
    },
    {
      id: "m-bia",
      organizerId: "casa",
      personId: BIA,
      role: "member",
      status: "active",
      joinedAt: YESTERDAY,
      lastUsedAt: null,
    },
  );
  store.transactions.push(
    transaction({}),
    transaction({ createdAt: "2026-11-01T12:00:00Z" }),
    // Written by the database: counts nowhere.
    transaction({ recurringSeriesId: "s1", authorMembershipId: "m-bia", organizerId: "casa" }),
  );
  store.inviteCounts.push({ utcDay: "2026-12-12", count: 2 });
  store.requestMetrics.push(
    { day: "2026-12-12", route: "transaction.record", outcome: "ok", durationMs: 100 },
    { day: "2026-12-12", route: "transaction.record", outcome: "ok", durationMs: 300 },
    { day: "2026-12-12", route: "category.list", outcome: "unexpected", durationMs: 50 },
    { day: "2026-12-11", route: "category.list", outcome: "unexpected", durationMs: 50 },
  );
  store.jobRuns.push(
    { job: "purge_deletion_log", ranAt: YESTERDAY, ok: false, removed: 0, pending: 0 },
    { job: "purge_deletion_log", ranAt: NOW, ok: true, removed: 2, pending: 0 },
  );
  return store;
}

describe("inMemoryAdminInsights", () => {
  it("answers the panel's numbers to the administrator", async () => {
    const overview = await inMemoryAdminInsights(seeded(), ADMIN).overview();
    expect(overview?.yesterday).toBe("2026-12-12");
    expect(overview?.computedAt).toEqual(NOW);
    expect(overview?.funnel).toEqual({
      signups: { total: 2, yesterday: 2 },
      activations: { total: 1, yesterday: 1 },
      acceptances_signup: { total: 1, yesterday: 1 },
      acceptances_before_you_start: { total: 1, yesterday: 0 },
      shared_organizers: { total: 1, yesterday: 1 },
      invitations_sent: { total: 2, yesterday: 2 },
      invitations_accepted: { total: 1, yesterday: 1 },
      first_expenses: { total: 1, yesterday: 0 },
    });
    expect(overview?.usage).toEqual({
      active7d: 1,
      active30d: 1,
      expensesYesterday: 1,
      peopleWithCard: 0,
      peopleWithSavingsBox: 0,
      peopleWithBenefit: 0,
    });
    expect(overview?.health).toEqual({
      requests: 3,
      unexpected: 1,
      records: 2,
      recordP95Ms: 290,
      jobs: [{ job: "purge_deletion_log", ranAt: NOW, ok: true, removed: 2, pending: 0 }],
    });
  });

  it("answers null to anyone who is not an administrator", async () => {
    const insights = inMemoryAdminInsights(seeded(), ANA);
    expect(await insights.overview()).toBeNull();
    expect(await insights.series(30)).toBeNull();
  });

  it("counts the invitations of the recorded series plus the live counters after it", async () => {
    const store = seeded();
    store.dailyMetrics.push({
      day: "2026-12-12",
      metric: "invitations_sent",
      value: 5,
      recordedAt: NOW,
    });
    store.inviteCounts.push({ utcDay: "2026-12-13", count: 1 });
    const overview = await inMemoryAdminInsights(store, ADMIN).overview();
    expect(overview?.funnel.invitations_sent).toEqual({ total: 6, yesterday: 5 });
  });

  it("answers the recorded rows of the window, and only them", async () => {
    const store = seeded();
    store.dailyMetrics.push(
      { day: "2026-12-12", metric: "signups", value: 2, recordedAt: NOW },
      { day: "2026-11-13", metric: "signups", value: 1, recordedAt: YESTERDAY },
      { day: "2026-11-12", metric: "signups", value: 9, recordedAt: YESTERDAY },
    );
    const series = await inMemoryAdminInsights(store, ADMIN).series(30);
    expect(series).toEqual({
      from: "2026-11-13",
      to: "2026-12-12",
      rows: [
        { day: "2026-11-13", metric: "signups", value: 1 },
        { day: "2026-12-12", metric: "signups", value: 2 },
      ],
      lastRecordedAt: NOW,
    });
    expect((await inMemoryAdminInsights(store, ADMIN).series(90))?.rows).toHaveLength(3);
  });

  it("refuses a window other than 30 or 90 days, and answers no record when nothing was kept", async () => {
    const insights = inMemoryAdminInsights(createInMemoryStore(), ADMIN);
    await expect(insights.series(7 as 30)).rejects.toBeInstanceOf(InvalidSeriesDaysError);
    const empty = createInMemoryStore();
    empty.admins.push(ADMIN);
    const series = await inMemoryAdminInsights(empty, ADMIN).series(90);
    expect(series?.rows).toEqual([]);
    expect(series?.lastRecordedAt).toBeNull();
  });
});
