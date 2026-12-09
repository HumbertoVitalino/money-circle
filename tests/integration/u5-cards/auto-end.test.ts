import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, type Sql } from "../support/db";
import { arrangeCardWorld, inviteAs, shareCard, sharesOf, type CardWorld } from "../support/cards";
import type { SplitMember } from "../support/income-split";
import { arrangeMember, arrangeShared } from "../support/organizers";
import { arrangeCard } from "../support/ledger";

// Intent 261206, U5 (BR2.6; NFR2.35, NFR3.39): when a membership ends, in the same transaction and
// after the reactions of IncomeSplit and Ledger, app.cards_on_membership_ended ends the active
// shares and cancels the invitations of that person with whom she no longer shares a shared
// organizer; outside that moment it is 42501; a failure undoes the whole exit.
const admin = adminSql();
const appServer = appServerSql();

let world: CardWorld;

/** The exit and the MembershipEnded reactions of contract 10, in one transaction of `caller`. */
function exitWithReactions(
  sql: Sql,
  caller: SplitMember,
  target: SplitMember,
  reason: "left" | "removed",
  failAfter = false,
): Promise<number> {
  return asPerson(sql, caller.person.id, async (tx) => {
    await tx`select app.end_membership(${target.membershipId}::uuid, ${reason})`;
    await tx`select app.freeze_split_on_exit(${target.membershipId}::uuid, ${reason})`;
    await tx`select app.refuse_pending_on_exit(${target.membershipId}::uuid)`;
    const [row] = await tx<{ n: number }[]>`
      select app.cards_on_membership_ended(${target.membershipId}::uuid) as n`;
    if (failAfter) await tx`select 1 / 0`;
    return row!.n;
  });
}

beforeEach(async () => {
  world = await arrangeCardWorld(appServer, admin);
});

describe("app.cards_on_membership_ended", () => {
  it("Ana leaves the only organizer she shares with Rafa: the share ends (no-shared-organizer)", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const changed = await exitWithReactions(appServer, world.ana, world.ana, "left");
    expect(changed).toBe(1);
    expect((await sharesOf(admin, world.cardId))[0]).toMatchObject({
      status: "ended",
      end_reason: "no-shared-organizer",
    });
  });

  it("the owner removes the guest: the share ends; a pending invitation of another card is cancelled", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    const second = await arrangeCard(appServer, world.rafa.person, { name: "Inter" });
    await inviteAs(appServer, world.rafa.person.id, second, world.caio.person.id);
    await exitWithReactions(appServer, world.rafa, world.ana, "removed");
    await exitWithReactions(appServer, world.rafa, world.caio, "removed");
    expect((await sharesOf(admin, world.cardId))[0]!.status).toBe("ended");
    expect((await sharesOf(admin, second))[0]).toMatchObject({
      status: "cancelled",
      end_reason: null,
    });
  });

  it("with another shared organizer in common, the share stays", async () => {
    const viagem = await arrangeShared(appServer, world.rafa.person, "Viagem");
    await arrangeMember(admin, viagem.organizerId, world.ana.person);
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    expect(await exitWithReactions(appServer, world.ana, world.ana, "left")).toBe(0);
    expect((await sharesOf(admin, world.cardId))[0]!.status).toBe("active");
  });

  it("only the shares of the person who left change", async () => {
    const caioCard = await arrangeCard(appServer, world.caio.person, { name: "Caio" });
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await shareCard(appServer, world.caio, caioCard, world.rafa);
    await exitWithReactions(appServer, world.ana, world.ana, "left");
    expect((await sharesOf(admin, caioCard))[0]!.status).toBe("active");
  });

  it("a forced failure after the reaction undoes the whole exit", async () => {
    await shareCard(appServer, world.rafa, world.cardId, world.ana);
    await expect(
      exitWithReactions(appServer, world.ana, world.ana, "left", true),
    ).rejects.toThrow();
    expect((await sharesOf(admin, world.cardId))[0]!.status).toBe("active");
    const [membership] = await admin<{ status: string }[]>`
      select status from app.membership where id = ${world.ana.membershipId}`;
    expect(membership!.status).toBe("active");
  });

  it("(a) outside the exit's transaction it is 42501", async () => {
    await expectDbError(
      asPerson(
        appServer,
        world.ana.person.id,
        (tx) => tx`select app.cards_on_membership_ended(${world.ana.membershipId}::uuid)`,
      ),
      "42501",
    );
    await asPerson(appServer, world.ana.person.id, async (tx) => {
      await tx`select app.end_membership(${world.ana.membershipId}::uuid, 'left')`;
    });
    await expectDbError(
      asPerson(
        appServer,
        world.ana.person.id,
        (tx) => tx`select app.cards_on_membership_ended(${world.ana.membershipId}::uuid)`,
      ),
      "42501",
    );
  });
});
