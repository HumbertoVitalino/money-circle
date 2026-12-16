import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor, type BalanceServices } from "@/app/_server/personal-balance-deps";
import { servicesFor, type Services } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { arrangeCardsVolume, type CardsVolume, dropCardsVolume } from "../support/cards-volume";
import { adminSql, createAuthUser, type LiveSession, liveSession } from "../support/db";
import { vacuumAnalyze } from "../support/income-split";
import { shiftMonth } from "../support/ledger";

// Intent 261206, U5: the server targets of performance-requirements (NFR1.47 to NFR1.50,
// NFR1.54 to NFR1.56, and NFR1.37 with the card invitations) against the local Supabase, with the
// reference volume of Q1 of U5 (u5-cards/reference-volume.sql on top of the U4 volume: Rafa's
// reference card, closing day 25, shared with Ana, 300 purchases in each of 36 invoices over the
// three shared organizers and the two Pessoais, 10% in installments, 5 payments and 5 transfers
// each, and 50 purchases a month on each of the 1.000 background cards). As in U1 to U4: after
// VACUUM ANALYZE, 10 warm-up runs, then 100 measures, the p95 as the 95th smallest; every measure
// opens the person's transaction and builds the ports as the server does (servicesFor). The p95
// of each measure is printed to the CI report.
//
// The two gates before the screens (plan, Step 13): the invoice with 600 purchases above 1 s
// brings the pagination in first (NFR1.56); the Pendências with invitations above 600 ms stop the
// work (NFR1.37).
const admin = adminSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 1_800_000;

let volume: CardsVolume;
let rafa: PersonSession;
let ana: LiveSession;
/** Rafa's other cards, so her list has 5 (NFR1.48). */
let extraCards: string[] = [];
const report: Record<string, string> = {};

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

async function measure(
  name: string,
  work: (run: number) => Promise<void>,
  before?: (run: number) => Promise<void>,
): Promise<number> {
  for (let run = 0; run < WARMUPS; run += 1) {
    await before?.(run);
    await work(run);
  }
  const samples: number[] = [];
  for (let run = 0; run < MEASURES; run += 1) {
    await before?.(WARMUPS + run);
    const started = performance.now();
    await work(WARMUPS + run);
    samples.push(performance.now() - started);
  }
  const value = p95(samples);
  report[name] = `${value.toFixed(1)} ms`;
  return value;
}

function as<T>(session: PersonSession, work: (services: Services) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx) => work(servicesFor(tx, session.personId)));
}

function okValue<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

/** A full invoice month: the previous one (the current one stops at today). */
const fullMonth = () => shiftMonth(volume.month, -1);

beforeAll(async () => {
  const person = await createAuthUser("u5vol", "Rafa");
  volume = await arrangeCardsVolume(admin, person);
  rafa = volume.person;
  ana = await liveSession(volume.guestId);
  // NFR1.48: 5 cards in her list (the reference card, the card of U4 and three more).
  extraCards = (
    await admin<{ id: string }[]>`
      insert into app.card (person_id, name, closing_day)
      select ${person.id}, 'Extra ' || g, 10 from generate_series(1, 3) as g
      returning id`
  ).map((r) => r.id);
  // NFR1.37: an invitation waiting for Rafa, from Membro 2's card.
  const [membro] = await admin<{ id: string }[]>`
    select person_id as id from app.user_profile where email = ${`${volume.tag}-membro-2@teste.local`}`;
  await admin`
    with card as (
      insert into app.card (person_id, name, closing_day) values (${membro!.id}, 'Do Membro', 5)
      returning id
    )
    insert into app.card_share (card_id, owner_person_id, guest_person_id)
    select id, ${membro!.id}, ${person.id} from card`;
  await vacuumAnalyze(admin, ["app.card", "app.card_share"]);
}, SLOW);

afterAll(async () => {
  console.info(`U5 performance (p95 of ${MEASURES}):\n${JSON.stringify(report, null, 2)}`);
  if (volume) await dropCardsVolume(admin, volume);
  await closeDatabase();
}, SLOW);

describe("the volume of U5 (Q1)", () => {
  it("has the reference card with about 300 purchases an invoice, and the background cards", async () => {
    const [row] = await admin<{ purchases: number; background: number; cards: number }[]>`
      select
        (select count(*)::int from app.transaction
          where card_id = ${volume.cardId} and invoice_month = ${fullMonth()}) as purchases,
        (select count(*)::int from app.card c join app.user_profile p on p.person_id = c.person_id
          where p.email like ${`${volume.tag}-fundo-%`}) as cards,
        (select count(*)::int from app.transaction t join app.card c on c.id = t.card_id
          join app.user_profile p on p.person_id = c.person_id
          where p.email like ${`${volume.tag}-fundo-%`}
            and t.invoice_month = ${fullMonth()}) as background`;
    expect(row!.purchases).toBeGreaterThanOrEqual(290);
    expect(row!.purchases).toBeLessThanOrEqual(310);
    expect(row!.cards).toBe(1_000);
    expect(row!.background).toBeGreaterThanOrEqual(40_000);
  });
});

describe("server targets of U5 (NFR1.47 to NFR1.50, NFR1.55)", () => {
  it(
    "the invoice of a month for the owner and for the guest: p95 up to 500 ms each (NFR1.47)",
    async () => {
      const month = fullMonth();
      const owner = await measure("getInvoice (owner)", async () => {
        const invoice = okValue(await as(rafa, (s) => s.cards.getInvoice(volume.cardId, month)));
        expect(invoice.visibleItems.length).toBeGreaterThan(200);
      });
      const guest = await measure("getInvoice (guest)", async () => {
        const invoice = okValue(await as(ana, (s) => s.cards.getInvoice(volume.cardId, month)));
        expect(invoice.notVisibleSumCents).toBeGreaterThan(0);
      });
      expect(owner, `owner: p95 ${owner.toFixed(1)} ms`).toBeLessThan(500);
      expect(guest, `guest: p95 ${guest.toFixed(1)} ms`).toBeLessThan(500);
    },
    SLOW,
  );

  it(
    "the list of 5 cards with the invoice of each in one read: p95 up to 300 ms (NFR1.48)",
    async () => {
      const value = await measure("listMyCards (5 cards)", async () => {
        const cards = okValue(await as(rafa, (s) => s.cards.listMyCards()));
        expect(cards).toHaveLength(5);
      });
      expect(value, `p95 ${value.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "canUseCard and getClosingDay: p95 up to 50 ms each, also for the guest (NFR1.49)",
    async () => {
      const can = await measure("canUseCard (guest)", async () => {
        expect(okValue(await as(ana, (s) => s.cards.canUseCard(volume.cardId)))).toBe(true);
      });
      const closing = await measure("getClosingDay (owner)", async () => {
        expect(okValue(await as(rafa, (s) => s.cards.getClosingDay(volume.cardId)))).toEqual({
          closingDay: 25,
        });
      });
      expect(can, `canUseCard: p95 ${can.toFixed(1)} ms`).toBeLessThan(50);
      expect(closing, `getClosingDay: p95 ${closing.toFixed(1)} ms`).toBeLessThan(50);
    },
    SLOW,
  );

  it(
    "the actions of the card: p95 up to 300 ms each (NFR1.50)",
    async () => {
      const card = extraCards[0]!;
      const month = fullMonth();
      const today = (
        await admin<{ d: string }[]>`
          select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') as d`
      )[0]!.d;
      const results: Record<string, number> = {};
      results.invite = await measure(
        "inviteToCard",
        async () => {
          okValue(await as(rafa, (s) => s.cards.inviteToCard(card, volume.guestId)));
        },
        async (run) => {
          if (run > 0)
            await admin`update app.card_share set status = 'cancelled'
                                   where card_id = ${card} and status = 'invited'`;
        },
      );
      results.cancel = await measure(
        "cancelInvite",
        async () => {
          okValue(await as(rafa, (s) => s.cards.cancelInvite(card)));
        },
        async () => {
          await admin`update app.card_share set status = 'cancelled'
                      where card_id = ${card} and status = 'invited'`;
          await admin`insert into app.card_share (card_id, owner_person_id, guest_person_id)
                      values (${card}, ${rafa.personId}, ${volume.guestId})`;
        },
      );
      results.answer = await measure(
        "answerCardInvite",
        async () => {
          okValue(await as(ana, (s) => s.cards.answerCardInvite(card, "refuse")));
        },
        async () => {
          await admin`insert into app.card_share (card_id, owner_person_id, guest_person_id)
                      values (${card}, ${rafa.personId}, ${volume.guestId})`;
        },
      );
      results.end = await measure(
        "endCardShare",
        async () => {
          okValue(await as(ana, (s) => s.cards.endCardShare(card)));
        },
        async () => {
          await admin`insert into app.card_share (card_id, owner_person_id, guest_person_id,
                                                  status, answered_at)
                      values (${card}, ${rafa.personId}, ${volume.guestId}, 'active', now())`;
        },
      );
      const payments: string[] = [];
      results.pay = await measure("recordPayment", async () => {
        const outcome = okValue(
          await as(rafa, (s) =>
            s.cards.recordPayment(volume.cardId, month, {
              amountCents: 100,
              paidOn: today,
              idempotencyKey: randomUUID(),
            }),
          ),
        );
        payments.push(outcome.recordId);
      });
      results.unpay = await measure("deletePayment", async (run) => {
        okValue(await as(rafa, (s) => s.cards.deletePayment(payments[run]!)));
      });
      const transfers: string[] = [];
      results.transfer = await measure("recordTransfer", async () => {
        const outcome = okValue(
          await as(ana, (s) =>
            s.cards.recordTransfer(volume.cardId, month, {
              amountCents: 100,
              transferredOn: today,
              idempotencyKey: randomUUID(),
            }),
          ),
        );
        transfers.push(outcome.recordId);
      });
      results.untransfer = await measure("deleteTransfer", async (run) => {
        okValue(await as(ana, (s) => s.cards.deleteTransfer(transfers[run]!)));
      });
      for (const [name, value] of Object.entries(results)) {
        expect(value, `${name}: p95 ${value.toFixed(1)} ms`).toBeLessThan(300);
      }
    },
    SLOW,
  );
});

describe("the Pendências with the card invitations (NFR1.37, gate of Step 13)", () => {
  it(
    "to confirm, refused, the splits waiting and the invitations: p95 up to 600 ms",
    async () => {
      const value = await measure("Pendências with invitations", async () => {
        const [pending, refused, waiting, invites] = await withPersonTransaction(rafa, (tx) => {
          const services = servicesFor(tx, rafa.personId);
          const balance: BalanceServices = balanceDepsFor(tx, services);
          return balance.personalBalance
            .waitingRange()
            .then((range) =>
              Promise.all([
                services.ledger.listMyPendingConfirmations(),
                services.ledger.listMyRefusedExpenses(),
                balance.incomeSplit.listWaitingSplits(range.from, range.to),
                services.cards.listMyCardInvites(),
              ]),
            );
        });
        expect(okValue(pending)).toHaveLength(50);
        expect(okValue(refused)).toHaveLength(50);
        okValue(waiting);
        expect(okValue(invites)).toHaveLength(1);
      });
      expect(value, `Pendências: p95 ${value.toFixed(1)} ms`).toBeLessThan(600);
    },
    SLOW,
  );
});

describe("the cost of the invoice (NFR1.54, NFR1.56)", () => {
  it(
    "depends on the month, not on the history: 36 months up to 12 months × 1,2 + 20 ms (NFR1.54)",
    async () => {
      const month = fullMonth();
      const read = async () => {
        okValue(await as(rafa, (s) => s.cards.getInvoice(volume.cardId, month)));
      };
      const all = await measure("getInvoice (36 months of purchases)", read);
      // The purchases of the invoices older than 12 months go (owner, in one transaction).
      const oldest = shiftMonth(volume.month, -11);
      await admin.begin(async (tx) => {
        await tx`delete from app.transaction
                 where card_id = ${volume.cardId} and invoice_month < ${oldest}`;
        await tx`delete from app.installment_purchase
                 where card_id = ${volume.cardId} and first_installment_month < ${oldest}
                   and not exists (select 1 from app.transaction t
                                   where t.installment_purchase_id = app.installment_purchase.id)`;
      });
      await vacuumAnalyze(admin, ["app.transaction", "app.installment_purchase"]);
      const year = await measure("getInvoice (12 months of purchases)", read);
      expect(all, `36: ${all.toFixed(1)} ms, 12: ${year.toFixed(1)} ms`).toBeLessThanOrEqual(
        year * 1.2 + 20,
      );
    },
    SLOW,
  );

  it(
    "with 600 purchases in one invoice, recorded in the report; above 1 s the pagination comes first (NFR1.56)",
    async () => {
      const month = fullMonth();
      // 300 more purchases in that invoice, as the generator writes them.
      await admin.begin(async (tx) => {
        await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
        await tx`
          insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                       author_membership_id, idempotency_key, ownership, card_id)
          select t.organizer_id, 'expense', t.amount_cents, t.category_id, t.occurred_on,
                 t.author_membership_id, gen_random_uuid(), t.ownership, t.card_id
          from app.transaction t, generate_series(1, 3)
          where t.card_id = ${volume.cardId} and t.invoice_month = ${month}
            and t.installment_purchase_id is null and t.ownership is distinct from 'member'
          limit 300`;
      });
      await vacuumAnalyze(admin, ["app.transaction"]);
      const [count] = await admin<{ n: number }[]>`
        select count(*)::int as n from app.transaction
        where card_id = ${volume.cardId} and invoice_month = ${month}`;
      expect(count!.n).toBeGreaterThanOrEqual(580);
      const value = await measure("getInvoice (600 purchases)", async () => {
        okValue(await as(rafa, (s) => s.cards.getInvoice(volume.cardId, month)));
      });
      expect(value, `600 purchases: p95 ${value.toFixed(1)} ms`).toBeLessThan(1_000);
    },
    SLOW,
  );
});
