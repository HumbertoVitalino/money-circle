import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { answerAs, recordAs, updateAs } from "../support/ownership";

// Intent 261206, U3: the Divisão counts only "split" (BR7.1; NFR1.26, through
// private.split_expense_total), a frozen month does not move when an expense is answered or
// changes owner (BR7.6), and the sums of NFR3.21 close to the cent with integers.
const admin = adminSql();
const appServer = appServerSql();

let month: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;

interface Line {
  membershipId: string;
  shareCents: number | null;
}

afterAll(async () => {
  await closeDatabase();
});

beforeEach(async () => {
  month = await currentMonth(admin);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
});

/** One expense of each of the five situations in `at`, all written by Ana. */
async function fiveSituations(at: string) {
  const day = `${at}-10`;
  const split = await recordAs(appServer, admin, casa, ana, {
    amountCents: 10_001,
    occurredOn: day,
  });
  const author = await recordAs(appServer, admin, casa, ana, {
    amountCents: 3_003,
    occurredOn: day,
    ownership: "author",
  });
  const confirmed = await recordAs(appServer, admin, casa, ana, {
    amountCents: 4_004,
    occurredOn: day,
    ownership: "member",
    owner: beto.membershipId,
  });
  await answerAs(appServer, beto, "transaction", confirmed, "confirmed", 0);
  const pending = await recordAs(appServer, admin, casa, ana, {
    amountCents: 2_002,
    occurredOn: day,
    ownership: "member",
    owner: beto.membershipId,
  });
  const refused = await recordAs(appServer, admin, casa, ana, {
    amountCents: 1_001,
    occurredOn: day,
    ownership: "member",
    owner: caio.membershipId,
  });
  await answerAs(appServer, caio, "transaction", refused, "refused", 0);
  return { split, author, confirmed, pending, refused };
}

describe("the Divisão counts only Dividida (BR7.1, NFR1.26)", () => {
  it("author and member, in any situation, stay out of the split total", async () => {
    await arrangeIncomes(appServer, casa, month, [500_000, 300_000, 200_000]);
    await fiveSituations(month);
    const answer = await monthSplitAs(appServer, ana, casa.organizerId, month);
    expect(answer.splitTotalCents).toBe(10_001);
    const shares = (answer.members as Line[]).map((l) => l.shareCents ?? 0);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10_001);
  });

  it("a frozen month does not move when an expense is answered or changes owner (BR7.6)", async () => {
    const past = shiftMonth(month, -1);
    await backdateOrganizer(admin, casa.organizerId, past);
    await arrangeIncomes(appServer, casa, past, [500_000, 300_000, 200_000]);
    const ids = await fiveSituations(past);
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    const frozen = await monthSplitAs(appServer, ana, casa.organizerId, past);

    await updateAs(appServer, ana, "transaction", ids.split, { ownership: "author" });
    await updateAs(appServer, ana, "transaction", ids.author, { ownership: "split" });
    await answerAs(appServer, beto, "transaction", ids.pending, "confirmed", 0);
    expect(await monthSplitAs(appServer, ana, casa.organizerId, past)).toEqual(frozen);
  });
});

describe("money stays exact (NFR3.21)", () => {
  it("the parts of every member (share inputs with the split quotas) close with expenseCents", async () => {
    await arrangeIncomes(appServer, casa, month, [500_000, 300_000, 200_000]);
    await fiveSituations(month);
    const period = {
      organizerId: casa.organizerId,
      fromDate: `${month}-01`,
      toDate: `${shiftMonth(month, 1)}-01`,
    };
    const split = await monthSplitAs(appServer, ana, casa.organizerId, month);
    const quota = new Map(
      (split.members as Line[]).map((l) => [l.membershipId, BigInt(l.shareCents ?? 0)]),
    );
    let parts = 0n;
    for (const member of [ana, beto, caio]) {
      const rows = await withPersonTransaction(member.person, (tx) =>
        createTransactionRepository(tx).shareInputs(period.fromDate, period.toDate),
      );
      for (const row of rows.filter((r) => r.organizerId === casa.organizerId)) {
        expect(Number.isSafeInteger(row.amountCents)).toBe(true);
        if (row.rule === "full") parts += BigInt(row.amountCents);
      }
      parts += quota.get(member.membershipId) ?? 0n;
    }
    const totals = await withPersonTransaction(ana.person, (tx) =>
      createTransactionRepository(tx).sumByKind(period),
    );
    expect(parts).toBe(BigInt(totals.expenseCents));
    expect(totals.expenseCents).toBe(10_001 + 3_003 + 4_004);
  });

  it("the month total without pending and refused, plus them, closes with every expense", async () => {
    await fiveSituations(month);
    const [row] = await admin<{ counted: string; waiting: string; all: string }[]>`
      select coalesce(sum(amount_cents) filter (
               where confirmation_status is null or confirmation_status = 'confirmed'), 0)::bigint::text
               as counted,
             coalesce(sum(amount_cents) filter (
               where confirmation_status in ('pending', 'refused')), 0)::bigint::text as waiting,
             coalesce(sum(amount_cents), 0)::bigint::text as all
      from app.transaction
      where organizer_id = ${casa.organizerId}`;
    const counted = BigInt(row!.counted);
    const waiting = BigInt(row!.waiting);
    expect(counted).toBe(10_001n + 3_003n + 4_004n);
    expect(waiting).toBe(2_002n + 1_001n);
    expect(counted + waiting).toBe(BigInt(row!.all));
  });
});
