import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
import {
  answerInviteAs,
  arrangeCardWorld,
  cancelInviteAs,
  endShareAs,
  inviteAs,
  shareCard,
  sharesOf,
  type CardWorld,
} from "../support/cards";
import { arrangeNamedPerson } from "../support/organizers";
import { arrangeCard } from "../support/ledger";

// Intent 261206, U5 (BR2.1 to BR2.5; NFR2.29, NFR3.38): the share of a card goes only through its
// four restricted functions. An invitation only to someone who shares an active shared organizer
// with the owner; one open share per card, also with two invitations at the same time; the final
// states never change; of two answers at the same time only one wins.
const admin = adminSql();
const appServer = appServerSql();
const other = appServerSql();

let world: CardWorld;

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin);
});

describe("app.invite_to_card", () => {
  it("invites a member of a shared organizer of the owner, as invited", async () => {
    const id = await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    const [share] = await sharesOf(admin, world.cardId);
    expect(share).toMatchObject({
      id,
      status: "invited",
      guest_person_id: world.ana.person.id,
      owner_person_id: world.rafa.person.id,
      end_reason: null,
    });
  });

  it("refuses a person who shares no organizer with the owner, and the owner herself (P0002)", async () => {
    const stranger = await arrangeNamedPerson(appServer, admin, "s", "Estranha");
    await expectDbError(
      inviteAs(appServer, world.rafa.person.id, world.cardId, stranger.id),
      "P0002",
    );
    await expectDbError(
      inviteAs(appServer, world.rafa.person.id, world.cardId, world.rafa.person.id),
      "P0002",
    );
  });

  it("refuses the card of another person and an archived card (P0002)", async () => {
    await expectDbError(
      inviteAs(appServer, world.ana.person.id, world.cardId, world.caio.person.id),
      "P0002",
    );
    const archived = await arrangeCard(appServer, world.rafa.person, { archived: true });
    await expectDbError(
      inviteAs(appServer, world.rafa.person.id, archived, world.ana.person.id),
      "P0002",
    );
  });

  it("keeps one open share per card, also with two invitations at the same time (CONFLICT)", async () => {
    const results = await Promise.allSettled([
      inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id),
      inviteAs(other, world.rafa.person.id, world.cardId, world.caio.person.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as { code?: string }).code).toBe(SQLSTATE.uniqueViolation);
    expect(
      (await sharesOf(admin, world.cardId)).filter((s) => s.status === "invited"),
    ).toHaveLength(1);
  });
});

describe("answer, cancel and end", () => {
  it("accepting makes the share active; refusing makes it refused and frees the card", async () => {
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, false);
    expect((await sharesOf(admin, world.cardId))[0]).toMatchObject({ status: "refused" });

    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    await answerInviteAs(appServer, world.ana.person.id, world.cardId, true);
    const shares = await sharesOf(admin, world.cardId);
    expect(shares.map((s) => s.status)).toEqual(["refused", "active"]);
    expect(shares[1]!.answered_at).not.toBeNull();
  });

  it("only the invited person answers; a third one gets P0002", async () => {
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    await expectDbError(
      answerInviteAs(appServer, world.caio.person.id, world.cardId, true),
      "P0002",
    );
    await expectDbError(
      answerInviteAs(appServer, world.rafa.person.id, world.cardId, true),
      "P0002",
    );
  });

  it("of two answers at the same time only one wins; the other gets CONFLICT", async () => {
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    const results = await Promise.allSettled([
      answerInviteAs(appServer, world.ana.person.id, world.cardId, true),
      answerInviteAs(other, world.ana.person.id, world.cardId, false),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as { code?: string }).code).toBe(SQLSTATE.uniqueViolation);
  });

  it("the owner cancels a waiting invitation; an answered one gives CONFLICT", async () => {
    await inviteAs(appServer, world.rafa.person.id, world.cardId, world.ana.person.id);
    await cancelInviteAs(appServer, world.rafa.person.id, world.cardId);
    expect((await sharesOf(admin, world.cardId))[0]).toMatchObject({ status: "cancelled" });
    await expectDbError(
      answerInviteAs(appServer, world.ana.person.id, world.cardId, true),
      "23505",
    );

    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await expectDbError(cancelInviteAs(appServer, world.rafa.person.id, world.cardId), "23505");
    await expectDbError(cancelInviteAs(appServer, world.ana.person.id, world.cardId), "P0002");
  });

  it("the owner stops sharing (owner-stopped) and the guest leaves (guest-left)", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await endShareAs(appServer, world.rafa.person.id, world.cardId);
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await endShareAs(appServer, world.ana.person.id, world.cardId);
    const shares = await sharesOf(admin, world.cardId);
    expect(shares.map((s) => [s.status, s.end_reason])).toEqual([
      ["ended", "owner-stopped"],
      ["ended", "guest-left"],
    ]);
    expect(shares.every((s) => s.ended_at !== null)).toBe(true);
  });

  it("final states never change: no end without an active share, no answer after the end", async () => {
    await expectDbError(endShareAs(appServer, world.rafa.person.id, world.cardId), "P0002");
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await expectDbError(endShareAs(appServer, world.caio.person.id, world.cardId), "P0002");
    await endShareAs(appServer, world.ana.person.id, world.cardId);
    await expectDbError(endShareAs(appServer, world.ana.person.id, world.cardId), "P0002");
    await expectDbError(
      answerInviteAs(appServer, world.ana.person.id, world.cardId, true),
      "23505",
    );
  });

  it("no client role writes app.card_share directly", async () => {
    await expectDbError(
      asPerson(
        appServer,
        world.rafa.person.id,
        (tx) => tx`insert into app.card_share (card_id, owner_person_id, guest_person_id)
                   values (${world.cardId}, ${world.rafa.person.id}, ${world.ana.person.id})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await expectDbError(
      asPerson(
        appServer,
        world.ana.person.id,
        (tx) => tx`update app.card_share set status = 'ended' where card_id = ${world.cardId}`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });
});
