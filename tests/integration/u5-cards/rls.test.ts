import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
import {
  answerInviteAs,
  arrangeCardWorld,
  endShareAs,
  inviteAs,
  payAs,
  shareCard,
  todaySp,
  transferAs,
  type CardWorld,
} from "../support/cards";
import { arrangeNamedPerson } from "../support/organizers";
import { currentMonth } from "../support/ledger";

// Intent 261206, U5 (NFR2.30, NFR2.32, NFR2.33; BR8.1): app.card is read by its owner and by the
// guest of an active share, never by a pending, refused or ended invitation nor by a non-member;
// the three new tables are read by role; no policy reads back the table that reads it (no cycle).
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;
let month: string;
let today: string;

function cardsSeenBy(personId: string, cardId: string) {
  return asPerson(
    appServer,
    personId,
    (tx) => tx<{ id: string }[]>`select id from app.card where id = ${cardId}`,
  );
}

function countAs(personId: string, table: string, cardId: string) {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ n: number }[]>`
      select count(*)::int as n from ${tx(`app.${table}`)} where card_id = ${cardId}`;
    return row!.n;
  });
}

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin);
  month = await currentMonth(admin);
  today = await todaySp(admin);
});

describe("app.card", () => {
  it("the owner and the guest of an active share read the card", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    expect(await cardsSeenBy(world.rafa.person.id, world.cardId)).toHaveLength(1);
    expect(await cardsSeenBy(world.ana.person.id, world.cardId)).toHaveLength(1);
  });

  it("a pending, refused or ended invitation and a non-member do not read it", async () => {
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    expect(await cardsSeenBy(world.ana.person.id, world.cardId)).toHaveLength(0);
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, false);
    expect(await cardsSeenBy(world.ana.person.id, world.cardId)).toHaveLength(0);
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await endShareAs(appServer, world.ana.person.id, world.cardId);
    expect(await cardsSeenBy(world.ana.person.id, world.cardId)).toHaveLength(0);
    const stranger = await arrangeNamedPerson(appServer, admin, "s", "Estranha");
    expect(await cardsSeenBy(stranger.id, world.cardId)).toHaveLength(0);
    expect(await cardsSeenBy(world.caio.person.id, world.cardId)).toHaveLength(0);
  });

  it("the guest does not change the card (only the owner updates it)", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const changed = await asPerson(appServer, world.ana.person.id, async (tx) => {
      const result = await tx`update app.card set name = 'Meu' where id = ${world.cardId}`;
      return result.count;
    });
    expect(changed).toBe(0);
  });
});

describe("the new tables by role", () => {
  it("app.card_share: the owner and the guest read their row; a third one nothing", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    expect(await countAs(world.rafa.person.id, "card_share", world.cardId)).toBe(1);
    expect(await countAs(world.ana.person.id, "card_share", world.cardId)).toBe(1);
    expect(await countAs(world.caio.person.id, "card_share", world.cardId)).toBe(0);
  });

  it("app.invoice_payment: the owner and the active guest; not after the share ends", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await payAs(appServer, world.rafa.person.id, world.cardId, month, {
      amountCents: 1_000,
      paidOn: today,
    });
    expect(await countAs(world.rafa.person.id, "invoice_payment", world.cardId)).toBe(1);
    expect(await countAs(world.ana.person.id, "invoice_payment", world.cardId)).toBe(1);
    expect(await countAs(world.caio.person.id, "invoice_payment", world.cardId)).toBe(0);
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    expect(await countAs(world.ana.person.id, "invoice_payment", world.cardId)).toBe(0);
  });

  it("app.invoice_transfer: the owner reads all; the active guest only hers", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await transferAs(appServer, world.ana.person.id, world.cardId, month, {
      amountCents: 500,
      transferredOn: today,
    });
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    await shareCard(appServer, world.rafa, world.cardId, world.caio);
    await transferAs(appServer, world.caio.person.id, world.cardId, month, {
      amountCents: 700,
      transferredOn: today,
    });
    expect(await countAs(world.rafa.person.id, "invoice_transfer", world.cardId)).toBe(2);
    expect(await countAs(world.caio.person.id, "invoice_transfer", world.cardId)).toBe(1);
    expect(await countAs(world.ana.person.id, "invoice_transfer", world.cardId)).toBe(0);
  });

  it("no client role writes the payment or the transfer tables", async () => {
    await expectDbError(
      asPerson(
        appServer,
        world.rafa.person.id,
        (tx) => tx`insert into app.invoice_payment (card_id, invoice_month, amount_cents, paid_on,
                                                     recorded_by_person_id, idempotency_key)
                   values (${world.cardId}, ${month}, 100, ${today}, ${world.rafa.person.id},
                           gen_random_uuid())`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        world.rafa.person.id,
        (tx) => tx`delete from app.invoice_transfer where card_id = ${world.cardId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("no cycle: reading card, card_share and the records together never recurses", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const rows = await asPerson(
      appServer,
      world.ana.person.id,
      (tx) => tx`select c.id
                 from app.card c
                 left join app.card_share s on s.card_id = c.id
                 left join app.invoice_payment p on p.card_id = c.id
                 left join app.invoice_transfer x on x.card_id = c.id
                 where c.id = ${world.cardId}`,
    );
    expect(rows.length).toBeGreaterThan(0);
  });
});
