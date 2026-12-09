import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
} from "../support/db";
import {
  answerInviteAs,
  arrangeCardWorld,
  cancelInviteAs,
  casaCardExpenseAs,
  endShareAs,
  insertCardExpense,
  invoiceAs,
  inviteAs,
  personalCardExpenseAs,
  shareCard,
  type CardWorld,
} from "../support/cards";
import { arrangeMember, arrangeNamedPerson, arrangeShared } from "../support/organizers";
import { endMembershipAs } from "../support/balance";
import { arrangeCard } from "../support/ledger";

// Intent 261206, U5 (NFR2.31, NFR3.34; BR4.1 to BR4.6, BR6.2; AC4.4.1): app.card_invoice. Rafa's
// card shared with Ana, with a Dividida of R$ 300,00 in the Casa, R$ 80,00 of Rafa's Pessoal,
// R$ 50,00 of Ana's Pessoal, and R$ 120,00 in "Viagem", an organizer Rafa left. Each sees in detail
// what is of the organizers she is an active member of; the rest is one sum that names nothing.
const admin = adminSql();
const appServer = appServerSql();

const MONTH = "2026-11";
const TOP_KEYS = [
  "guestShareCents",
  "guestSharePartial",
  "notVisibleSumCents",
  "paidCents",
  "payments",
  "status",
  "totalCents",
  "transferredCents",
  "transfers",
  "visibleItems",
  "waitingOrganizers",
];
const ITEM_KEYS = [
  "amountCents",
  "categoryId",
  "confirmationStatus",
  "description",
  "installment",
  "occurredOn",
  "organizerId",
  "organizerKind",
  "organizerName",
  "ownerDisplayName",
  "ownership",
  "transactionId",
];

let world: CardWorld;
let viagem: { organizerId: string; categoryId: string };
let rafaInViagem: string;
let anaPersonal: string;
let rafaPersonal: string;
let viagemPurchase: string;

beforeAll(async () => {
  world = await arrangeCardWorld(appServer, admin, { closingDay: 25 });
  await shareCard(appServer, world.rafa, world.cardId, world.ana);

  // Viagem: Ana's, with Rafa and Caio; Rafa buys there on his card, then leaves.
  const shared = await arrangeShared(appServer, world.ana.person, "Viagem");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${shared.organizerId}, 'Passagens', 'expense', true, 0)`;
  viagem = { organizerId: shared.organizerId, categoryId };
  rafaInViagem = await arrangeMember(admin, shared.organizerId, world.rafa.person);
  await arrangeMember(admin, shared.organizerId, world.caio.person);
  viagemPurchase = await asPerson(appServer, world.rafa.person.id, (tx) =>
    insertCardExpense(tx, viagem, rafaInViagem, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-05`,
      amountCents: 12_000,
      description: "Hotel na serra",
    }),
  );
  const rafaThere = { person: world.rafa.person, membershipId: rafaInViagem };
  await endMembershipAs(appServer, rafaThere, rafaThere, "left");

  await casaCardExpenseAs(appServer, world.casa, world.ana, {
    cardId: world.cardId,
    occurredOn: `${MONTH}-10`,
    amountCents: 30_000,
    description: "Mercado do mês",
  });
  rafaPersonal = await personalCardExpenseAs(appServer, world.rafa, {
    cardId: world.cardId,
    occurredOn: `${MONTH}-11`,
    amountCents: 8_000,
    description: "Presente segredo",
  });
  anaPersonal = await personalCardExpenseAs(appServer, world.ana, {
    cardId: world.cardId,
    occurredOn: `${MONTH}-12`,
    amountCents: 5_000,
    description: "Farmácia particular",
  });
});

describe("what each one sees (AC4.4.1)", () => {
  it("(a) Ana sees the Casa, her Pessoal and Viagem in detail, and Rafa's Pessoal only in the sum", async () => {
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.totalCents).toBe(55_000);
    expect(invoice.notVisibleSumCents).toBe(8_000);
    expect(invoice.visibleItems.map((i) => i.amountCents).sort()).toEqual([12_000, 30_000, 5_000]);
    expect(JSON.stringify(invoice)).not.toContain(rafaPersonal);
    expect(JSON.stringify(invoice)).not.toContain("Presente segredo");
  });

  it("(b) and (c) Rafa sees Ana's Pessoal and Viagem only in the sum, and Viagem is never named", async () => {
    const invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    expect(invoice.totalCents).toBe(55_000);
    expect(invoice.notVisibleSumCents).toBe(17_000);
    expect(invoice.visibleItems.map((i) => i.amountCents).sort()).toEqual([30_000, 8_000]);
    const text = JSON.stringify(invoice);
    for (const hidden of [
      anaPersonal,
      viagemPurchase,
      viagem.organizerId,
      viagem.categoryId,
      "Viagem",
      "Hotel na serra",
      "Farmácia particular",
      world.ana.person.space.organizerId,
      `${MONTH}-12`,
      `${MONTH}-05`,
    ]) {
      expect(text).not.toContain(hidden);
    }
    expect(invoice.waitingOrganizers.map((o) => o.name)).toEqual(["Casa"]);
  });

  it("Ana's waiting organizers name both organizers she is a member of", async () => {
    const invoice = await invoiceAs(appServer, world.ana.person.id, world.cardId, MONTH);
    expect(invoice.guestSharePartial).toBe(true);
    expect(invoice.waitingOrganizers.map((o) => o.name).sort()).toEqual(["Casa", "Viagem"]);
  });

  it("(d) the answer has the closed list of keys, also in each item", async () => {
    const invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    expect(Object.keys(invoice).sort()).toEqual(TOP_KEYS);
    for (const item of invoice.visibleItems) expect(Object.keys(item).sort()).toEqual(ITEM_KEYS);
    const personal = invoice.visibleItems.find((i) => i.organizerKind === "personal")!;
    expect(personal).toMatchObject({ ownership: null, confirmationStatus: null });
  });

  it("the total is the visible items plus the sum (NFR3.34), and a deleted purchase leaves the invoice", async () => {
    const extra = await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-20`,
      amountCents: 1_234,
    });
    let invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    const visible = invoice.visibleItems.reduce((s, i) => s + Number(i.amountCents), 0);
    expect(invoice.totalCents).toBe(visible + invoice.notVisibleSumCents);
    expect(invoice.totalCents).toBe(56_234);
    await admin`delete from app.transaction where id = ${extra}`;
    invoice = await invoiceAs(appServer, world.rafa.person.id, world.cardId, MONTH);
    expect(invoice.totalCents).toBe(55_000);
  });

  it("a purchase after the closing day is in the next month's invoice", async () => {
    await casaCardExpenseAs(appServer, world.casa, world.rafa, {
      cardId: world.cardId,
      occurredOn: `${MONTH}-26`,
      amountCents: 999,
    });
    const next = await invoiceAs(appServer, world.rafa.person.id, world.cardId, "2026-12");
    expect(next.totalCents).toBe(999);
    expect(next.status).toBe("open");
  });
});

describe("who reads (BR4.4) and the month", () => {
  it("(e) a pending, refused, cancelled or ended invitation, a non-member and no session get 42501", async () => {
    const card = await arrangeCard(appServer, world.rafa.person, { closingDay: 25 });
    const read = (personId: string) => invoiceAs(appServer, personId, card, MONTH);
    await inviteAs(appServer, world.rafa.person.id, card, world.caio.person.id);
    await expectDbError(read(world.caio.person.id), "42501");
    await answerInviteAs(appServer, world.caio.person.id, card, false);
    await expectDbError(read(world.caio.person.id), "42501");
    await inviteAs(appServer, world.rafa.person.id, card, world.caio.person.id);
    await cancelInviteAs(appServer, world.rafa.person.id, card);
    await expectDbError(read(world.caio.person.id), "42501");
    await shareCard(appServer, world.rafa, card, world.caio);
    await endShareAs(appServer, world.caio.person.id, card);
    await expectDbError(read(world.caio.person.id), "42501");
    const stranger = await arrangeNamedPerson(appServer, admin, "s", "Estranha");
    await expectDbError(read(stranger.id), "42501");
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select app.card_invoice(${card}::uuid, ${MONTH})`,
      ),
      "42501",
    );
    // The owner reads always, also without a share.
    expect((await read(world.rafa.person.id)).totalCents).toBe(0);
  });

  it("a malformed month is 22023", async () => {
    for (const month of ["2026-13", "2026-1", "x", ""]) {
      await expectDbError(invoiceAs(appServer, world.rafa.person.id, world.cardId, month), "22023");
    }
  });
});
