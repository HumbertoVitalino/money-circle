import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeCardWorld,
  casaCardExpenseAs,
  payAs,
  shareCard,
  todaySp,
  transferAs,
  type CardWorld,
} from "../support/cards";
import { arrangeIncomes, backdateOrganizer, monthSplitAs } from "../support/income-split";
import { shareInputsAs } from "../support/balance";
import { updateAs } from "../support/ownership";

// Intent 261206, U5 (BR3.4, BR7.1, BR7.2; NFR9.2): a purchase on the card counts in its invoice
// month everywhere the month is read: the Divisão (private.split_expense_total through
// app.month_split), the share inputs of U4 (app.my_share_inputs) and the invalidation of the
// stored balance, from the lesser of the old and the new month. Payments and transfers invalidate
// nothing.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;

async function lastMarkId(): Promise<number> {
  const [row] = await admin<
    { id: string | null }[]
  >`select max(id)::text as id from app.balance_dirty_log`;
  return Number(row!.id ?? 0);
}

async function marksSince(id: number) {
  return admin<{ person_id: string; from_month: string | null }[]>`
    select person_id, to_char(from_month, 'YYYY-MM') as from_month
    from app.balance_dirty_log where id > ${id} order by person_id`;
}

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25 });
  await backdateOrganizer(admin, world.casa.organizerId, "2026-09");
  await arrangeIncomes(appServer, world.casa, "2026-01", [100_000, 100_000, 100_000]);
  await shareCard(appServer, world.rafa, world.cardId, world.ana);
});

describe("the month in which a card purchase counts", () => {
  it("a purchase after the closing day counts in the next month in the Divisão", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-10-28",
      amountCents: 30_000,
    });
    const october = await monthSplitAs(appServer, world.ana, world.casa.organizerId, "2026-10");
    const november = await monthSplitAs(appServer, world.ana, world.casa.organizerId, "2026-11");
    expect(october.splitTotalCents).toBe(0);
    expect(november.splitTotalCents).toBe(30_000);
  });

  it("and in app.my_share_inputs", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-10-28",
      amountCents: 30_000,
    });
    const rows = await shareInputsAs(appServer, world.rafa.person.id, "2026-10", "2026-11");
    const casa = rows.filter((r) => r.organizer_id === world.casa.organizerId);
    expect(casa.map((r) => [r.month, r.amount_cents, r.rule])).toEqual([
      ["2026-11", 30_000, "split"],
    ]);
  });

  it("a purchase without a card still counts in the month of its date", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: null,
      occurredOn: "2026-10-28",
      amountCents: 1_000,
    });
    const october = await monthSplitAs(appServer, world.ana, world.casa.organizerId, "2026-10");
    expect(october.splitTotalCents).toBe(1_000);
  });
});

describe("the invalidation of the stored balance (NFR9.2)", () => {
  it("writing on the card invalidates from the invoice month, for every member", async () => {
    const before = await lastMarkId();
    await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-10-28",
    });
    const marks = await marksSince(before);
    expect(new Set(marks.map((m) => m.from_month))).toEqual(new Set(["2026-11"]));
    expect(new Set(marks.map((m) => m.person_id))).toEqual(
      new Set([world.rafa.person.id, world.ana.person.id, world.caio.person.id]),
    );
  });

  it("taking the card off invalidates from the lesser of the old and the new month", async () => {
    const id = await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-10-28",
    });
    const before = await lastMarkId();
    await updateAs(appServer, world.ana, "transaction", id, { card_id: null });
    const marks = await marksSince(before);
    expect(new Set(marks.map((m) => m.from_month))).toEqual(new Set(["2026-10"]));
  });

  it("BR7.1: a payment and a transfer invalidate nothing", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.ana, {
      cardId: world.cardId,
      occurredOn: "2026-10-28",
    });
    const today = await todaySp(admin);
    const before = await lastMarkId();
    await payAs(appServer, world.rafa.person.id, world.cardId, "2026-11", {
      amountCents: 1_000,
      paidOn: today,
    });
    await transferAs(appServer, world.ana.person.id, world.cardId, "2026-11", {
      amountCents: 1_000,
      transferredOn: today,
    });
    expect(await marksSince(before)).toEqual([]);
  });
});
