import { describe, expect, it } from "vitest";
import { ANA, addMember, BETO, CAIO, createWorld } from "@/testing/organizers-harness";
import { createOrganizer } from "./manage-organizers";
import { leaveOrganizer, loadMembers, removeMember } from "./members";

async function casaWithBeto() {
  const world = await createWorld();
  const created = await createOrganizer({ name: "Casa" }, { run: world.runFor(ANA) });
  if (!created.ok) throw new Error("setup failed");
  const casa = created.value.organizerId;
  const betoMembership = addMember(world, casa, BETO);
  return { world, casa, betoMembership };
}

describe("loadMembers (F3, T12)", () => {
  it("lists the active members by joining date, the pending invitations and the owner's impact", async () => {
    const { world, casa, betoMembership } = await casaWithBeto();
    world.store.invitations.push(
      {
        invitationId: crypto.randomUUID(),
        organizerId: casa,
        invitedEmail: "nova@exemplo.com",
        invitedByMembershipId: betoMembership,
        tokenHash: "a".repeat(64),
        sentAt: new Date(Date.now() - 1_000),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
      {
        invitationId: crypto.randomUUID(),
        organizerId: casa,
        invitedEmail: "velha@exemplo.com",
        invitedByMembershipId: betoMembership,
        tokenHash: "b".repeat(64),
        sentAt: new Date(Date.now() - 8 * 86_400_000),
        expiresAt: new Date(Date.now() - 86_400_000),
      },
    );
    const result = await loadMembers({ organizerId: casa }, { run: world.runFor(ANA) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ organizerName: "Casa", myRole: "owner" });
    expect(result.value.members.map((m) => [m.displayName, m.role, m.isMe])).toEqual([
      ["Ana", "owner", true],
      ["Beto", "member", false],
    ]);
    // The expired one is deleted on listing (BR10.8).
    expect(result.value.invitations.map((i) => i.email)).toEqual(["nova@exemplo.com"]);
    expect(world.store.invitations.some((i) => i.invitedEmail === "velha@exemplo.com")).toBe(false);
    expect(result.value.deleteImpact).toEqual({ transactionCount: 0, memberCount: 1 });
  });

  it("gives a member no deletion impact, a non-member NOT_FOUND and the personal FORBIDDEN", async () => {
    const { world, casa } = await casaWithBeto();
    const asBeto = await loadMembers({ organizerId: casa }, { run: world.runFor(BETO) });
    expect(asBeto).toMatchObject({ ok: true, value: { myRole: "member", deleteImpact: null } });
    expect(await loadMembers({ organizerId: casa }, { run: world.runFor(CAIO) })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(
      await loadMembers({ organizerId: world.personalOf(ANA) }, { run: world.runFor(ANA) }),
    ).toEqual({ ok: false, error: { code: "FORBIDDEN", reason: "organizer.personal" } });
  });
});

describe("leaveOrganizer (F6, BR11.2, BR11.3)", () => {
  it("turns the member into an ex-member, publishes MembershipEnded and goes back to Pessoal", async () => {
    const { world, casa, betoMembership } = await casaWithBeto();
    expect(await leaveOrganizer({ organizerId: casa }, { run: world.runFor(BETO) })).toEqual({
      ok: true,
      value: undefined,
    });
    expect(world.store.memberships.find((m) => m.id === betoMembership)).toMatchObject({
      status: "ended",
      personId: null,
      displayName: null,
      lastUsedAt: null,
    });
    expect(world.events.at(-1)).toMatchObject({
      type: "MembershipEnded",
      organizerId: casa,
      membershipId: betoMembership,
      reason: "left",
    });
    expect(await world.runFor(BETO)((s) => s.port.getLastUsedOrganizer())).toEqual({
      ok: true,
      value: world.personalOf(BETO),
    });
    // The organizer is gone from her switcher (AC4.5.2).
    const mine = await world.runFor(BETO)((s) => s.port.listMyOrganizers());
    expect(mine.ok && mine.value.map((o) => o.organizerId)).not.toContain(casa);
  });

  it('refuses the owner ("Para sair, apague o organizador.") and a non-member', async () => {
    const { world, casa } = await casaWithBeto();
    expect(await leaveOrganizer({ organizerId: casa }, { run: world.runFor(ANA) })).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", reason: "membership.ownerCannotLeave" },
    });
    expect(await leaveOrganizer({ organizerId: casa }, { run: world.runFor(CAIO) })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("removeMember (F7, BR11.1, BR11.4)", () => {
  it("lets the owner remove another member, who becomes an ex-member", async () => {
    const { world, casa, betoMembership } = await casaWithBeto();
    expect(
      await removeMember(
        { organizerId: casa, membershipId: betoMembership },
        { run: world.runFor(ANA) },
      ),
    ).toEqual({ ok: true, value: { membershipId: betoMembership } });
    expect(world.events.at(-1)).toMatchObject({ type: "MembershipEnded", reason: "removed" });
    expect(await world.runFor(BETO)((s) => s.port.requireActiveMembership(casa))).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("refuses a member without the role with FORBIDDEN, with no effect", async () => {
    const { world, casa } = await casaWithBeto();
    const caio = addMember(world, casa, CAIO, 2_000);
    expect(
      await removeMember({ organizerId: casa, membershipId: caio }, { run: world.runFor(BETO) }),
    ).toEqual({ ok: false, error: { code: "FORBIDDEN", reason: "membership.ownerOnly" } });
    expect(world.store.memberships.find((m) => m.id === caio)).toMatchObject({ status: "active" });
  });

  it("refuses the owner removing herself, an unknown member and a non-member", async () => {
    const { world, casa } = await casaWithBeto();
    const ownerMembership = world.store.memberships.find(
      (m) => m.organizerId === casa && m.role === "owner",
    )!.id;
    expect(
      await removeMember(
        { organizerId: casa, membershipId: ownerMembership },
        { run: world.runFor(ANA) },
      ),
    ).toEqual({ ok: false, error: { code: "FORBIDDEN", reason: "membership.cannotRemoveSelf" } });
    expect(
      await removeMember(
        { organizerId: casa, membershipId: crypto.randomUUID() },
        { run: world.runFor(ANA) },
      ),
    ).toEqual({ ok: false, error: { code: "NOT_FOUND", reason: "membership.not_found" } });
    expect(
      await removeMember({ organizerId: casa, membershipId: "x" }, { run: world.runFor(ANA) }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      await removeMember(
        { organizerId: casa, membershipId: ownerMembership },
        { run: world.runFor(CAIO) },
      ),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});
