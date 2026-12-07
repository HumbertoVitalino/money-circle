import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { deleteAccount } from "@/account/application/delete-account";
import { createAccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import { closeDatabase } from "@/platform/db/client";
import { SessionRevokedError } from "@/platform/db/errors";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { userProfile } from "@/platform/db/schema";
import { eventBus } from "@/platform/events/registry";
import { adminSql, appServerSql, liveSession, type Sql } from "../support/db";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  leftoversOf,
  type SplitCasa,
} from "../support/income-split";
import {
  arrangeCard,
  arrangePurchase,
  currentMonth,
  monthsBetween,
  shiftMonth,
} from "../support/ledger";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
} from "../support/organizers";

// F8, BR21.16–BR21.19, NFR3.31, NFR9.30: the whole account deletion of U7 against the local
// Supabase, through the composition the screen uses (the real registry, in the person's
// transaction with her live session).
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

/**
 * Ana owns "Casa" with Beto (consents and profile income sources, a split expense, a purchase on
 * Ana's card), is alone in "Viagem", has her Pessoal, an acceptance, and a pending invitation to
 * her email elsewhere.
 */
async function arrangeAccount() {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  const [ana, beto] = casa.members as [SplitCasa["members"][0], SplitCasa["members"][0]];
  const month = await currentMonth(admin);
  const past = shiftMonth(month, -1);
  await arrangeIncomes(appServer, casa, past, [300_000, 200_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 90_000 });
  const cardId = await arrangeCard(appServer, ana.person, { closingDay: 5 });
  const purchaseId = await arrangePurchase(appServer, ana.person, {
    organizerId: casa.organizerId,
    authorMembershipId: ana.membershipId,
    categoryId: casa.categoryId,
    cardId,
    closingDay: 5,
    totalAmountCents: 30_000,
    installmentCount: 3,
    purchasedOn: `${month}-02`,
  });
  const viagem = await arrangeShared(appServer, ana.person, "Viagem");
  await admin`insert into app.policy_acceptance (person_id, policy_version, terms_version, accepted_at, channel)
              values (${ana.person.id}, '2026-12-v1', '2026-12-v1', now(), 'signup-form')`;
  const caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  const outro = await arrangeShared(appServer, caio, "Outro");
  await arrangeInvitation(admin, {
    organizerId: outro.organizerId,
    invitedByMembershipId: outro.ownerMembershipId,
    email: ana.person.email,
  });
  return { casa, ana, beto, cardId, purchaseId, viagem, outro };
}

async function sharedTotals(sql: Sql, organizerId: string) {
  const [row] = await sql<{ total: number; rows: number }[]>`
    select coalesce(sum(amount_cents), 0)::int as total, count(*)::int as rows
    from app.transaction where organizer_id = ${organizerId}`;
  return row!;
}

async function personRows(personId: string) {
  const [row] = await admin<Record<string, number>[]>`
    select (select count(*)::int from auth.users where id = ${personId}) as users,
           (select count(*)::int from auth.identities where user_id = ${personId}) as identities,
           (select count(*)::int from auth.sessions where user_id = ${personId}) as sessions,
           (select count(*)::int from app.user_profile where person_id = ${personId}) as profiles,
           (select count(*)::int from app.policy_acceptance where person_id = ${personId}) as acceptances,
           (select count(*)::int from app.membership where person_id = ${personId}) as memberships,
           (select count(*)::int from app.card where person_id = ${personId}) as cards,
           (select count(*)::int from app.organizer where personal_owner_id = ${personId}) as personal,
           (select count(*)::int from app.account_deletion_log where person_id = ${personId}) as logged`;
  return row!;
}

describe("account deletion (F8; BR21.17–BR21.19)", () => {
  it("deletes everything of hers and keeps the shared totals equal", async () => {
    const a = await arrangeAccount();
    const totalsBefore = await sharedTotals(admin, a.casa.organizerId);

    const result = await deleteAccountFor(a.ana.person, { confirmation: "EXCLUIR" });

    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(await personRows(a.ana.person.id)).toEqual({
      users: 0,
      identities: 0,
      sessions: 0,
      profiles: 0,
      acceptances: 0,
      memberships: 0,
      cards: 0,
      personal: 0,
      logged: 1,
    });
    // Viagem, where she was alone, is gone; Casa goes to Beto (BR12.2).
    expect(
      await admin`select 1 from app.organizer where id = ${a.viagem.organizerId}`,
    ).toHaveLength(0);
    const [owner] = await admin`select id from app.membership
                                where organizer_id = ${a.casa.organizerId} and role = 'owner' and status = 'active'`;
    expect(owner?.id).toBe(a.beto.membershipId);
    // Her preference in Casa and her income sources are deleted (intent 261206 BR5.4); the
    // purchase stays without the card.
    expect(await leftoversOf(admin, a.ana.membershipId, a.ana.person.id)).toEqual({
      settings: 0,
      sources: 0,
    });
    expect(await leftoversOf(admin, a.beto.membershipId, a.beto.person.id)).toMatchObject({
      sources: 1,
    });
    const [purchase] =
      await admin`select card_id from app.installment_purchase where id = ${a.purchaseId}`;
    expect(purchase).toEqual({ card_id: null });
    // No invitation to her email is left (NFR7.7), and the shared totals are equal (BR21.19).
    expect(
      await admin`select 1 from app.invitation where invited_email = ${a.ana.person.email}`,
    ).toHaveLength(0);
    expect(await sharedTotals(admin, a.casa.organizerId)).toEqual(totalsBefore);
  });

  it("refuses without EXCLUIR, with no effect (BR21.16)", async () => {
    const a = await arrangeAccount();
    const result = await deleteAccountFor(a.ana.person, { confirmation: "excluir" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(await personRows(a.ana.person.id)).toMatchObject({ users: 1, profiles: 1, logged: 0 });
  });

  it("deletes once with two simultaneous requests from two devices (NFR9.30)", async () => {
    const a = await arrangeAccount();
    const other = await liveSession(a.ana.person.id);
    const outcomes = await Promise.allSettled([
      deleteAccountFor(a.ana.person, { confirmation: "EXCLUIR" }),
      deleteAccountFor(other, { confirmation: "EXCLUIR" }),
    ]);
    const deleted = outcomes.filter(
      (o) => o.status === "fulfilled" && o.value.ok && o.value.value.deleted,
    );
    expect(deleted).toHaveLength(1);
    // The other one waited on the lock ("conta já excluída") or found its session gone.
    for (const outcome of outcomes) {
      if (outcome.status === "rejected") expect(outcome.reason).toBeInstanceOf(SessionRevokedError);
      else expect(outcome.value.ok).toBe(true);
    }
    expect(await personRows(a.ana.person.id)).toMatchObject({ users: 0, logged: 1 });
  });

  it("deletes nothing when a step fails after the removal (all or nothing)", async () => {
    const a = await arrangeAccount();
    const totalsBefore = await sharedTotals(admin, a.casa.organizerId);
    await expect(
      withPersonTransaction(a.ana.person, (tx) => {
        const real = createAccountDeletionRepository(tx);
        return deleteAccount(
          { confirmation: "EXCLUIR" },
          {
            personId: a.ana.person.id,
            deletion: {
              ...real,
              deleteMine: async () => {
                await real.deleteMine();
                throw new Error("failed after the removal");
              },
            },
            publish: (event) => eventBus.publish(tx, event),
          },
        );
      }),
    ).rejects.toThrow("failed after the removal");
    expect(await personRows(a.ana.person.id)).toMatchObject({
      users: 1,
      profiles: 1,
      acceptances: 1,
      cards: 1,
      personal: 1,
      logged: 0,
    });
    expect(
      await admin`select 1 from app.organizer where id = ${a.viagem.organizerId}`,
    ).toHaveLength(1);
    expect(await leftoversOf(admin, a.ana.membershipId, a.ana.person.id)).toEqual({
      settings: 1,
      sources: 1,
    });
    expect(await sharedTotals(admin, a.casa.organizerId)).toEqual(totalsBefore);
  });

  it("another device works before and is refused after the deletion (BR21.17)", async () => {
    const a = await arrangeAccount();
    const other = await liveSession(a.ana.person.id);
    const read = () =>
      withPersonTransaction(other, async (tx) => {
        const rows = await tx.select().from(userProfile);
        return rows.length;
      });
    expect(await read()).toBe(1);

    await deleteAccountFor(a.ana.person, { confirmation: "EXCLUIR" });

    await expect(read()).rejects.toBeInstanceOf(SessionRevokedError);
  });

  it("answers 'already deleted' to a deletion in a transaction where the row is gone (BR21.18)", async () => {
    const a = await arrangeAccount();
    const other = await liveSession(a.ana.person.id);
    await deleteAccountFor(a.ana.person, { confirmation: "EXCLUIR" });
    // The second device's session went with the account: its request ends the session.
    await expect(deleteAccountFor(other, { confirmation: "EXCLUIR" })).rejects.toBeInstanceOf(
      SessionRevokedError,
    );
    expect(await personRows(a.ana.person.id)).toMatchObject({ users: 0, logged: 1 });
  });
});

describe("volume (NFR1.26)", () => {
  it("deletes an account with 10,000 transactions, 5 shared organizers and 24 closed months in under 3 s", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "v", "Ana");
    const month = await currentMonth(admin);
    const months = monthsBetween(shiftMonth(month, -24), shiftMonth(month, -1));

    // 10,000 transactions in her Pessoal, spread over the 24 months.
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key)
                select ${ana.space.organizerId}, 'expense', 1 + (random() * 50000)::int,
                       ${ana.space.expenseCategoryId}, (${`${months[0]}-01`}::date + (g % 720)),
                       ${ana.space.membershipId}, gen_random_uuid()
                from generate_series(1, 10000) as g`;

    // 5 shared organizers owned by her, created 24 months ago, each with one partner; both gave
    // the consent and have a profile income source from the first of the 24 closed months
    // (intent 261206: the income belongs to the person), and split expenses in every one of them:
    // her exit freezes the 24 months of each one.
    await addSource(appServer, ana, { startMonth: months[0]!, amountCents: 500_000 });
    const sharedIds: string[] = [];
    for (let index = 0; index < 5; index++) {
      const shared = await arrangeShared(appServer, ana, `Casa ${index}`);
      sharedIds.push(shared.organizerId);
      await backdateOrganizer(admin, shared.organizerId, months[0]!);
      const partner = await arrangeNamedPerson(appServer, admin, `p${index}`, `Membro ${index}`);
      const partnerMembershipId = await arrangeMember(admin, shared.organizerId, partner);
      await addSource(appServer, partner, {
        startMonth: months[0]!,
        amountCents: 100_000 + index * 50_000,
      });
      const categoryId = randomUUID();
      await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                  values (${categoryId}, ${shared.organizerId}, 'Moradia', 'expense', true, 0)`;
      const ids = [shared.ownerMembershipId, partnerMembershipId];
      await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
                  select unnest(${ids}::uuid[]), ${shared.organizerId}`;
      await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                               occurred_on, author_membership_id, idempotency_key,
                                               split_mode)
                  select ${shared.organizerId}, 'expense', 1 + (random() * 50000)::int, ${categoryId},
                         (${`${months[0]}-10`}::date + make_interval(months => g % 24))::date,
                         (${ids}::uuid[])[1 + g % 2], gen_random_uuid(),
                         'split'
                  from generate_series(0, 199) as g`;
    }
    await admin.unsafe("vacuum analyze app.transaction");
    await admin.unsafe("vacuum analyze app.income_source_amount");

    const started = performance.now();
    const result = await deleteAccountFor(ana, { confirmation: "EXCLUIR" });
    const ms = performance.now() - started;

    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(await personRows(ana.id)).toMatchObject({ users: 0, profiles: 0, logged: 1 });
    // Her exit froze the 24 closed months of each of the 5 organizers in the same transaction.
    const [frozen] = await admin<{ snapshots: number }[]>`
      select count(*)::int as snapshots from app.split_snapshot
      where organizer_id = any(${sharedIds}::uuid[])`;
    expect(frozen?.snapshots).toBe(5 * 24);
    expect(ms, `the deletion took ${Math.round(ms)} ms`).toBeLessThan(3_000);
  });
});
