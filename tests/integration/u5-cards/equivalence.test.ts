import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor } from "@/app/_server/personal-balance-deps";
import { servicesFor } from "@/app/_server/use-cases";
import { createCardsPort } from "@/cards/application/cards-port";
import type { CardsPortV1 } from "@/cards/contracts/cards-port.v1";
import { splitByShares, type ShareWeight } from "@/cards/domain/guest-share";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { balancePortsOver } from "@/testing/balance-harness";
import { type InMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { backdateJoin } from "../support/balance";
import {
  arrangeCardWorld,
  type CardWorld,
  casaCardExpenseAs,
  payAs,
  personalCardExpenseAs,
  shareCard,
  todaySp,
  transferAs,
} from "../support/cards";
import { adminSql, appServerSql } from "../support/db";
import {
  addSource,
  backdateOrganizer,
  giveConsent,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, monthsBetween, shiftMonth } from "../support/ledger";
import { mirrorStore } from "../support/mirror";

// Intent 261206, U5 (NFR3.35, NFR8.11; team.md "Regras que existem em TypeScript e em SQL"):
// (a) splitByShares (src/cards/domain/guest-share.ts) and private.split_cents_by_shares give the
// same cents for the same weights and ranks; (b) the same scene with a shared card, in the local
// Supabase and, copied row by row (support/mirror.ts), in the in-memory doubles: the invoice of
// each month for the owner, the guest and a member without the card, the list of cards, and the
// U4 balance, which now counts each card purchase in its invoice month, answer the same through
// the same ports. The purchases have no installments (the mirror copies none).
const admin = adminSql();
const appServer = appServerSql();
const SLOW = 120_000;

afterAll(async () => {
  await closeDatabase();
});

describe("splitByShares and private.split_cents_by_shares (NFR3.35)", () => {
  const cases: { total: number; shares: ShareWeight[] }[] = [];
  const ids = Array.from({ length: 5 }, () => randomUUID());
  cases.push({
    total: 0,
    shares: ids.slice(0, 3).map((id, i) => ({ membershipId: id, weight: 1, rank: i })),
  });
  cases.push({
    total: 10,
    shares: ids.slice(0, 3).map((id) => ({ membershipId: id, weight: 1, rank: 1 })),
  });
  cases.push({
    total: 10_001,
    shares: ids.slice(0, 3).map((id) => ({ membershipId: id, weight: 0, rank: 1 })),
  });
  cases.push({ total: 1, shares: [] });
  cases.push({
    total: 99_999,
    shares: [
      { membershipId: ids[0]!, weight: 3_333, rank: 3 },
      { membershipId: ids[1]!, weight: 3_333, rank: 1 },
      { membershipId: ids[2]!, weight: 3_334, rank: 2 },
    ],
  });
  for (let seed = 1; seed <= 20; seed += 1) {
    cases.push({
      total: (seed * 7_919) % 1_000_003,
      shares: ids.slice(0, 1 + (seed % 5)).map((id, i) => ({
        membershipId: id,
        weight: (seed * (i + 3) * 104_729) % 600_001,
        rank: (seed + i) % 3,
      })),
    });
  }

  it.each(cases.map((c, index) => [index, c] as const))(
    "case %i: the same parts in the same order, adding up to the total",
    async (_index, { total, shares }) => {
      const [row] = await admin<{ parts: { membershipId: string; cents: number }[] }[]>`
        select private.split_cents_by_shares(${total}::bigint, ${JSON.stringify(shares)}::text::jsonb)
          as parts`;
      const fromSql = row!.parts.map((p) => ({
        membershipId: p.membershipId,
        cents: Number(p.cents),
      }));
      const fromTs = splitByShares(total, shares);
      expect(fromTs).toEqual(fromSql);
      const sum = fromTs.reduce((acc, p) => acc + p.cents, 0);
      expect(sum).toBe(shares.some((s) => s.weight > 0) ? total : 0);
    },
  );
});

describe("Cards in TypeScript and in SQL (NFR8.11)", () => {
  let world: CardWorld;
  let store: InMemoryStore;
  let first: string;
  let second: string;
  let current: string;

  beforeAll(async () => {
    world = await arrangeCardWorld(appServer, admin, { closingDay: 10 });
    const { casa, rafa, ana, caio, cardId } = world;
    current = await currentMonth(admin);
    first = shiftMonth(current, -2);
    second = shiftMonth(current, -1);
    const start = shiftMonth(current, -3);
    await backdateOrganizer(admin, casa.organizerId, start);
    for (const member of casa.members) await backdateJoin(admin, member.membershipId, start);
    for (const member of casa.members) await giveConsent(appServer, casa, member);
    await addSource(appServer, rafa, { startMonth: start, amountCents: 600_000 });
    await addSource(appServer, ana, { startMonth: start, amountCents: 300_000 });
    // Caio's income starts in the second month: the first one waits for him.
    await addSource(appServer, caio, { startMonth: second, amountCents: 100_000 });
    await shareCard(appServer, rafa, cardId, ana);

    const casaOn = (author: SplitMember, day: string, input: object) =>
      casaCardExpenseAs(appServer, casa, author, { cardId, occurredOn: day, ...input });
    // Closing day 10: up to the 10th in the invoice of its own month, after it in the next one.
    await casaOn(rafa, `${first}-05`, { amountCents: 9_999 });
    await casaOn(ana, `${first}-15`, { amountCents: 4_321, ownership: "author" });
    await casaOn(rafa, `${first}-20`, { amountCents: 1_234, ownership: "author" });
    await casaOn(caio, `${first}-08`, { cardId: null, amountCents: 7_000 });
    await casaOn(rafa, `${second}-10`, { amountCents: 3_333 });
    await casaOn(ana, `${second}-25`, { amountCents: 2_000 });
    await personalCardExpenseAs(appServer, ana, {
      cardId,
      occurredOn: `${second}-03`,
      amountCents: 1_500,
    });
    await personalCardExpenseAs(appServer, rafa, {
      cardId,
      occurredOn: `${first}-28`,
      amountCents: 8_800,
    });
    const today = await todaySp(admin);
    await payAs(appServer, rafa.person.id, cardId, second, { amountCents: 5_000, paidOn: today });
    await transferAs(appServer, ana.person.id, cardId, second, {
      amountCents: 1_000,
      transferredOn: today,
    });
    for (const [member, cents] of [
      [rafa, 100_000],
      [ana, 50_000],
      [caio, 0],
    ] as const) {
      await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                  values (${member.person.id}, ${cents}, ${`${start}-01`}::date)`;
    }
    store = await mirrorStore(
      admin,
      casa.members.map((m) => m.person.id),
      [casa.organizerId, ...casa.members.map((m) => m.person.space.organizerId)],
    );
  }, SLOW);

  /** The same reads of Cards, in the same order, over any of the two ports. */
  async function readCards(cards: CardsPortV1) {
    const invoices = [];
    for (const month of [first, second, current]) {
      invoices.push(await cards.getInvoice(world.cardId, month));
    }
    return { invoices, list: await cards.listMyCards() };
  }

  /** The U4 reads, as in u4-balance/equivalence.test.ts, over any of the two sets of ports. */
  async function readBalance(ports: ReturnType<typeof balancePortsOver>) {
    const from = shiftMonth(current, -3);
    const sorted = <T>(rows: T[]) => [...rows].map((r) => JSON.stringify(r)).sort();
    const inputs = await ports.ledger.getMyShareInputs(from, current);
    const shares = await ports.incomeSplit.getMyShares(from, current);
    const balances = [];
    for (const month of monthsBetween(from, current)) {
      balances.push(await ports.personalBalance.getMonthBalance(month));
    }
    return {
      inputs: inputs.ok ? sorted(inputs.value) : inputs,
      shares: shares.ok ? sorted(shares.value) : shares,
      balances,
    };
  }

  function fromDatabase(member: SplitMember) {
    return withPersonTransaction(member.person, async (tx) => {
      const services = servicesFor(tx, member.person.id);
      const balance = balanceDepsFor(tx, services);
      return {
        cards: await readCards(services.cards),
        balance: await readBalance({
          organizers: services.organizers,
          ledger: services.ledger,
          income: balance.income,
          incomeSplit: balance.incomeSplit,
          personalBalance: balance.personalBalance,
        }),
      };
    });
  }

  async function fromMemory(member: SplitMember) {
    const personId = member.person.id;
    const repos = inMemoryRepositories(store, personId);
    const cards = createCardsPort({
      personId,
      cards: repos.cards,
      shares: repos.cardShares,
      invoices: repos.invoices,
      records: repos.invoiceRecords,
      now: store.now,
    });
    return {
      cards: await readCards(cards),
      balance: await readBalance(balancePortsOver(store, personId)),
    };
  }

  it.each(["Rafa", "Ana", "Caio"])(
    "%s: the invoices, the list of cards and the U4 balance are the same",
    async (name) => {
      const member = world.casa.members.find((m) => m.person.name === name)!;
      const database = await fromDatabase(member);
      const memory = await fromMemory(member);
      expect(memory.cards.invoices).toEqual(database.cards.invoices);
      expect(memory.cards.list).toEqual(database.cards.list);
      expect(memory.balance.inputs).toEqual(database.balance.inputs);
      expect(memory.balance.shares).toEqual(database.balance.shares);
      expect(memory.balance.balances).toEqual(database.balance.balances);
      expect(database.balance.balances.every((b) => b.ok)).toBe(true);
    },
    SLOW,
  );

  it("the scene is not empty: the owner's invoices have purchases, the guest has a share", async () => {
    const rafa = await fromDatabase(world.rafa);
    const ana = await fromDatabase(world.ana);
    const totals = rafa.cards.invoices.map((i) => (i.ok ? i.value.totalCents : -1));
    // first: 9.999; second: 4.321 + 1.234 + 8.800 + 3.333 + 1.500; current: 2.000.
    expect(totals).toEqual([9_999, 19_188, 2_000]);
    const second = ana.cards.invoices[1]!;
    expect(second.ok && second.value.notVisibleSumCents).toBe(8_800);
    expect(second.ok && second.value.guestShareCents).toBeGreaterThan(0);
  });
});
