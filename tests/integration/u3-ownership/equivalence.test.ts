import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  type ConfirmationInput,
  type ConfirmationStatus,
  decideConfirmation,
  type Ownership,
  shareRule,
} from "@/ledger/domain/ownership";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { monthBounds } from "@/shared-kernel/month-ref";
import { adminSql, appServerSql } from "../support/db";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { answerAs, recordAs } from "../support/ownership";

// Intent 261206, U3 (NFR8.7; team.md "Regras que existem em TypeScript e em SQL"): the rules that
// exist on both sides give the same answer over the whole table of cases.
// - decideConfirmation against app.decide_confirmation (BR2.1, BR3.1 to BR3.6): every old choice
//   and situation, every new choice, with and without a reopen, every writer (the named one, the
//   author, someone else, nobody), with the named membership active or ended. One query answers
//   the whole table, so the SQL side runs exactly as written.
// - shareRule against the `rule` of the repository's share inputs query (BR7.4), for each viewer
//   over expenses in every situation, Pessoal included.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

const A = randomUUID();
const B = randomUUID();
const C = randomUUID();
const NOW = "2026-12-07T12:00:00.000Z";
const ANSWERED = "2026-12-01T09:30:00.000Z";

type Old = { ownership: Ownership | null; owner: string | null; status: ConfirmationStatus | null };

const OLD: Old[] = [
  { ownership: null, owner: null, status: null },
  { ownership: "split", owner: null, status: null },
  { ownership: "author", owner: null, status: null },
  ...(["pending", "confirmed", "refused"] as const).flatMap((status) => [
    { ownership: "member" as const, owner: B, status },
    { ownership: "member" as const, owner: C, status },
  ]),
];
const NEW: { ownership: Ownership | null; owner: string | null }[] = [
  { ownership: null, owner: null },
  { ownership: "split", owner: null },
  { ownership: "author", owner: null },
  { ownership: "member", owner: B },
  { ownership: "member", owner: C },
];

function cases(): ConfirmationInput[] {
  const all: ConfirmationInput[] = [];
  for (const old of OLD) {
    for (const next of NEW) {
      for (const reopened of [false, true]) {
        for (const writer of [A, B, C, null]) {
          for (const namedActive of [true, false]) {
            all.push({
              oldOwnership: old.ownership,
              oldOwner: old.owner,
              oldStatus: old.status,
              oldAnsweredAt: old.status && old.status !== "pending" ? ANSWERED : null,
              newOwnership: next.ownership,
              newOwner: next.owner,
              reopened,
              writer,
              namedActive,
              now: NOW,
            });
          }
        }
      }
    }
  }
  return all;
}

describe("decideConfirmation and app.decide_confirmation (NFR8.7)", () => {
  it("give the same status and answer time over the whole table of cases", async () => {
    const table = cases();
    expect(table.length).toBe(OLD.length * NEW.length * 2 * 4 * 2);
    const column = <K extends keyof ConfirmationInput>(key: K) => table.map((c) => c[key]);
    const rows = await admin<{ n: number; status: string | null; answered_at: string | null }[]>`
      select c.n, d.status,
             to_char(d.answered_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
               as answered_at
      from unnest(
        ${column("oldOwnership") as string[]}::text[],
        ${column("oldOwner") as string[]}::uuid[],
        ${column("oldStatus") as string[]}::text[],
        ${column("oldAnsweredAt") as string[]}::timestamptz[],
        ${column("newOwnership") as string[]}::text[],
        ${column("newOwner") as string[]}::uuid[],
        ${column("reopened")}::boolean[],
        ${column("writer") as string[]}::uuid[],
        ${column("namedActive")}::boolean[]
      ) with ordinality as c(old_ownership, old_owner, old_status, old_answered_at,
                              new_ownership, new_owner, reopened, writer, named_active, n)
      cross join lateral app.decide_confirmation(
        c.old_ownership, c.old_owner, c.old_status, c.old_answered_at, c.new_ownership,
        c.new_owner, c.reopened, c.writer, c.named_active, ${NOW}::timestamptz) d
      order by c.n`;
    expect(rows).toHaveLength(table.length);
    const differences = table.flatMap((input, index) => {
      const sql = rows[index]!;
      const ts = decideConfirmation(input);
      const same = sql.status === ts.status && sql.answered_at === ts.answeredAt;
      return same ? [] : [{ input, sql, ts }];
    });
    expect(differences).toEqual([]);
    // The table reaches every outcome.
    expect(new Set(rows.map((r) => r.status))).toEqual(
      new Set([null, "pending", "confirmed", "refused"]),
    );
  });
});

describe("shareRule and the rule of the share inputs query (BR7.4, NFR8.7)", () => {
  it("give the same rule for each viewer over every situation, Pessoal included", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
    const month = await currentMonth(admin);
    const day = `${month}-10`;
    // The amounts are powers of two, so each sum of the query names the expenses in it.
    const record = (amountCents: number, extra: Parameters<typeof recordAs>[4] = {}) =>
      recordAs(appServer, admin, casa, ana, { amountCents, occurredOn: day, ...extra });
    const named = (owner: SplitMember) => ({
      ownership: "member" as const,
      owner: owner.membershipId,
    });
    await record(1_000);
    await record(2_000, { ownership: "author" });
    await record(4_000, named(beto));
    const confirmed = await record(8_000, named(beto));
    await answerAs(appServer, beto, "transaction", confirmed, "confirmed", 0);
    const refused = await record(16_000, named(beto));
    await answerAs(appServer, beto, "transaction", refused, "refused", 0);
    const caioConfirmed = await record(32_000, named(caio));
    await answerAs(appServer, caio, "transaction", caioConfirmed, "confirmed", 0);

    const expenses = await admin<
      {
        amount_cents: number;
        ownership: Ownership | null;
        author_membership_id: string;
        owner_membership_id: string | null;
        confirmation_status: ConfirmationStatus | null;
      }[]
    >`select amount_cents, ownership, author_membership_id, owner_membership_id,
             confirmation_status
      from app.transaction where organizer_id = ${casa.organizerId}`;
    expect(expenses).toHaveLength(6);

    const { fromDate, toDate } = monthBounds(month);
    for (const viewer of [ana, beto, caio]) {
      const rows = await withPersonTransaction(viewer.person, (tx) =>
        createTransactionRepository(tx).shareInputs(fromDate, toDate),
      );
      // The query sums by rule (NFR1.23): the TypeScript side sums shareRule the same way.
      const expected = new Map<string, number>();
      for (const expense of expenses) {
        const rule = shareRule({
          organizerKind: "shared",
          ownership: expense.ownership,
          authorMembershipId: expense.author_membership_id,
          ownerMembershipId: expense.owner_membership_id,
          confirmationStatus: expense.confirmation_status,
          viewerMembershipId: viewer.membershipId,
        });
        expected.set(rule, (expected.get(rule) ?? 0) + Number(expense.amount_cents));
      }
      const shared = rows.filter((r) => r.organizerId === casa.organizerId);
      expect(
        Object.fromEntries(shared.map((r) => [r.rule, r.amountCents])),
        `viewer ${viewer.person.name}`,
      ).toEqual(Object.fromEntries(expected));
      expect(shared).toHaveLength(expected.size);
      // Pessoal: every expense of the person's own organizer is hers in full.
      for (const row of rows.filter((r) => r.organizerKind === "personal")) {
        expect(row.rule).toBe("full");
      }
    }
  });
});
