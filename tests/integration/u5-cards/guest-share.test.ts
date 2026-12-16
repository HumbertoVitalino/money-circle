import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import {
  arrangeCardWorld,
  casaCardExpenseAs,
  endShareAs,
  insertCardExpense,
  invoiceAs,
  personalCardExpenseAs,
  shareCard,
  type CardWorld,
} from "../support/cards";
import { arrangeIncomes, backdateOrganizer, type SplitMember } from "../support/income-split";
import { arrangeMember, arrangeShared } from "../support/organizers";
import { arrangeSnapshot, backdateExit, endMembershipAs, monthSplitsAs } from "../support/balance";

// Intent 261206, U5 (NFR3.35 (a), (c), (d); BR6.1 revised 2026-12-09, BR6.2, BR3.4, BR3.5,
// AC4.6.1): the guest's share of an invoice. Whole for her Pessoal, for what she wrote in an
// organizer the owner is not an active member of, and for "Só de [ela]" confirmed; her quota of the
// Dividido subtotal by the month's Divisão (open, frozen or with fewer than 2 members), which is
// U4's share_cents when the card holds the organizer's whole Dividido; partial while a Divisão waits.
const admin = adminSql();
const appServer = appServerSql();

const MONTH = "2026-11";

let world: CardWorld;

async function cardExpenseByOwner(
  sql: Sql,
  input: {
    organizerId: string;
    categoryId: string;
    author: SplitMember;
    cardId: string;
    amountCents: number;
    ownership: "split" | "author" | "member";
    owner?: SplitMember;
    status?: "pending" | "confirmed" | "refused";
  },
): Promise<string> {
  const id = randomUUID();
  await sql.begin(async (tx) => {
    await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
    await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                          occurred_on, author_membership_id, idempotency_key,
                                          ownership, owner_membership_id, confirmation_status,
                                          card_id)
             values (${id}, ${input.organizerId}, 'expense', ${input.amountCents},
                     ${input.categoryId}, ${`${MONTH}-10`}, ${input.author.membershipId},
                     ${randomUUID()}, ${input.ownership}, ${input.owner?.membershipId ?? null},
                     ${input.ownership === "member" ? (input.status ?? "pending") : null},
                     ${input.cardId})`;
  });
  return id;
}

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25 });
  await backdateOrganizer(admin, world.casa.organizerId, "2026-10");
  await shareCard(appServer, world.rafa, world.cardId, world.ana);
});

describe("the rules of BR6.1", () => {
  it("AC4.6.1: a Dividida of R$ 300,00 at 40% and a confirmed Só da Ana of R$ 100,00 give R$ 220,00", async () => {
    await arrangeIncomes(appServer, world.casa, "2026-01", [300_000, 400_000, 300_000]);
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 30_000,
      ownership: "split",
    });
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 10_000,
      ownership: "member",
      owner: world.ana,
      status: "confirmed",
    });
    for (const reader of [world.rafa, world.ana]) {
      const invoice = await invoiceAs(appServer, reader.person.id, world.cardId, MONTH);
      expect(invoice.guestShareCents).toBe(22_000);
      expect(invoice.guestSharePartial).toBe(false);
    }
  });

  it("waiting, refused and Só de Rafa count zero; Ana's Pessoal counts whole", async () => {
    await arrangeIncomes(appServer, world.casa, "2026-01", [300_000, 400_000, 300_000]);
    for (const status of ["pending", "refused"] as const) {
      await cardExpenseByOwner(admin, {
        ...world.casa,
        author: world.rafa,
        cardId: world.cardId,
        amountCents: 7_000,
        ownership: "member",
        owner: world.ana,
        status,
      });
    }
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.ana,
      cardId: world.cardId,
      amountCents: 6_000,
      ownership: "member",
      owner: world.rafa,
      status: "confirmed",
    });
    await personalCardExpenseAs(appServer, world.ana, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-03`,
      amountCents: 5_000,
    });
    await personalCardExpenseAs(appServer, world.rafa, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-03`,
      amountCents: 8_000,
    });
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(5_000);
  });

  it("an organizer without the owner: what Ana wrote there counts whole, whatever its ownership", async () => {
    const viagem = await arrangeShared(appServer, world.ana.person, "Viagem");
    const categoryId = randomUUID();
    await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                values (${categoryId}, ${viagem.organizerId}, 'Passagens', 'expense', true, 0)`;
    await arrangeMember(admin, viagem.organizerId, world.caio.person);
    await asPerson(appServer, world.ana.person.id, (tx) =>
      insertCardExpense(
        tx,
        { organizerId: viagem.organizerId, categoryId },
        viagem.ownerMembershipId,
        { cardId: world.cardId, occurredOn: `${MONTH}-04`, amountCents: 40_000 },
      ),
    );
    const invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(40_000);
    expect(invoice.guestSharePartial).toBe(false);
    expect(invoice.notVisibleSumCents).toBe(40_000);
  });

  it("a waiting Divisão leaves the share partial and outside the sum (BR6.2)", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-10`,
      amountCents: 30_000,
    });
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(0);
    expect(invoice.guestSharePartial).toBe(true);
    expect(invoice.waitingOrganizers).toEqual([
      { organizerId: world.casa.organizerId, name: "Casa" },
    ]);
  });

  it("without an active share the share is zero; a new guest gets her own", async () => {
    await arrangeIncomes(appServer, world.casa, "2026-01", [100_000, 100_000, 100_000]);
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 30_000,
      ownership: "split",
    });
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    expect(
      (await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH)).guestShareCents,
    ).toBe(0);
    await shareCard(appServer, world.rafa, world.cardId, world.caio);
    expect(
      (await invoiceAs(appServer, world.caio.person.id, world.cardId, MONTH)).guestShareCents,
    ).toBe(10_000);
  });
});

describe("the quota is U4's (NFR3.35 (a))", () => {
  it("open month with leftover cents: the quota is Ana's share_cents of app.my_month_splits", async () => {
    await arrangeIncomes(appServer, world.casa, "2026-01", [100_000, 100_000, 100_000]);
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 10_001,
      ownership: "split",
    });
    const [split] = await monthSplitsAs(appServer, world.ana.person.id, MONTH, MONTH);
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(split!.status).toBe("complete");
    expect(invoice.guestShareCents).toBe(split!.share_cents);
  });

  it("a frozen month uses the stored share", async () => {
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 20_000,
      ownership: "split",
    });
    await arrangeSnapshot(admin, world.casa, MONTH, 20_000, [
      { member: world.rafa, basisPoints: 5_000, shareCents: 10_000 },
      { member: world.ana, basisPoints: 3_000, shareCents: 6_000 },
      { member: world.caio, basisPoints: 2_000, shareCents: 4_000 },
    ]);
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(6_000);
  });

  it("fewer than 2 active members: all of it for her when she is the one (no-split of U4)", async () => {
    const dupla = await arrangeShared(appServer, world.ana.person, "Dupla");
    const categoryId = randomUUID();
    await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
                values (${categoryId}, ${dupla.organizerId}, 'Contas', 'expense', true, 0)`;
    const rafaThere = {
      person: world.rafa.person,
      membershipId: await arrangeMember(admin, dupla.organizerId, world.rafa.person),
    };
    await asPerson(appServer, world.rafa.person.id, (tx) =>
      insertCardExpense(
        tx,
        { organizerId: dupla.organizerId, categoryId },
        rafaThere.membershipId,
        {
          cardId: world.cardId,
          occurredOn: `${MONTH}-04`,
          amountCents: 9_000,
        },
      ),
    );
    await endMembershipAs(appServer, rafaThere, rafaThere, "left");
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(9_000);
  });

  it("she left the organizer before the invoice month: its purchases count zero (BR3.5)", async () => {
    // Rafa and Ana still share "Viagem", so the share stays active.
    const viagem = await arrangeShared(appServer, world.rafa.person, "Viagem");
    await arrangeMember(admin, viagem.organizerId, world.ana.person);
    await arrangeIncomes(appServer, world.casa, "2026-01", [100_000, 100_000, 100_000]);
    await cardExpenseByOwner(admin, {
      ...world.casa,
      author: world.rafa,
      cardId: world.cardId,
      amountCents: 30_000,
      ownership: "split",
    });
    await endMembershipAs(appServer, world.ana, world.ana, "left");
    await backdateExit(admin, world.ana.membershipId, "2026-10");
    const invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    expect(invoice.guestShareCents).toBe(0);
  });
});
