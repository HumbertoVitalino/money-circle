import { beforeEach, describe, expect, it } from "vitest";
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
  inviteAs,
  myInvitesAs,
  type CardWorld,
} from "../support/cards";

// Intent 261206, U5 (NFR2.29, F5): app.my_card_invites is the only read of a pending invitation by
// the invited person: only the card's id and name and the owner's name as she sees her in a shared
// organizer of both; never an email nor the closing day; only the caller's own invitations.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin, { cardName: "Cartão da casa" });
  await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
});

describe("app.my_card_invites", () => {
  it("(a) gives the invited person one row with the card's name and the owner's name, only three columns", async () => {
    const rows = await myInvitesAs(appServer, world.ana.person.id);
    expect(rows).toEqual([
      { card_id: world.cardId, card_name: "Cartão da casa", owner_label: "Rafa" },
    ]);
    expect(Object.keys(rows[0]!).sort()).toEqual(["card_id", "card_name", "owner_label"]);
  });

  it("(b) the row goes after accepting", async () => {
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, true);
    expect(await myInvitesAs(appServer, world.ana.person.id)).toEqual([]);
  });

  it("(b) the row goes after refusing and after the owner cancels", async () => {
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, false);
    expect(await myInvitesAs(appServer, world.ana.person.id)).toEqual([]);
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    expect(await myInvitesAs(appServer, world.ana.person.id)).toHaveLength(1);
    await cancelInviteAs(appServer, world.rafa.person.id, world.cardId);
    expect(await myInvitesAs(appServer, world.ana.person.id)).toEqual([]);
  });

  it("(c) the owner and a third person do not get Ana's invitation", async () => {
    expect(await myInvitesAs(appServer, world.rafa.person.id)).toEqual([]);
    expect(await myInvitesAs(appServer, world.caio.person.id)).toEqual([]);
  });

  it("(d) without a session it is 42501", async () => {
    await expectDbError(
      asAnonymousAuthenticated(appServer, (tx) => tx`select * from app.my_card_invites()`),
      "42501",
    );
  });

  it("(e) the answer has no email and no closing day", async () => {
    const rows = await myInvitesAs(appServer, world.ana.person.id);
    const text = JSON.stringify(rows);
    expect(text).not.toContain(world.rafa.person.email);
    expect(text).not.toContain("@");
    expect(text).not.toContain("closing");
    expect(Object.values(rows[0]!)).not.toContain(25);
  });

  it("the invited person does not read the card itself before accepting (NFR2.30)", async () => {
    const rows = await asPerson(
      appServer,
      world.ana.person.id,
      (tx) => tx`select id from app.card where id = ${world.cardId}`,
    );
    expect(rows).toHaveLength(0);
  });
});
