import { describe, expect, it, vi } from "vitest";
import { hashInviteCode } from "@/organizers/domain/invite-code";
import {
  ANA,
  addMember,
  BETO,
  CAIO,
  createWorld,
  PEOPLE,
  recordingMailer,
  type World,
} from "@/testing/organizers-harness";
import {
  acceptInvitation,
  cancelInvitation,
  deliverInvitation,
  openInvitation,
  prepareInvitation,
  prepareResend,
} from "./invitations";
import { createOrganizer } from "./manage-organizers";

const CODE = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";
const ORIGIN = "https://orcabeto.local";

async function casa() {
  const world = await createWorld();
  const created = await createOrganizer({ name: "Casa" }, { run: world.runFor(ANA) });
  if (!created.ok) throw new Error("setup failed");
  return { world, casa: created.value.organizerId };
}

let codes = 0;

function inviteDeps(world: World, personId = ANA, quota = vi.fn(async () => true)) {
  return {
    run: world.runFor(personId),
    takeQuota: quota,
    personId,
    newCode: () => `${CODE.slice(0, 42)}${String.fromCharCode(65 + (codes++ % 26))}`,
  };
}

function limiter(blocked = false) {
  return {
    allowInviteOpen: vi.fn(async () => !blocked),
    recordUnknownInvite: vi.fn(async () => {}),
  };
}

describe("prepareInvitation and deliverInvitation (F4, BR10.1, BR10.7)", () => {
  it("writes the invitation, then sends the email with the inviter, the organizer and the link", async () => {
    const { world, casa: organizerId } = await casa();
    const deps = inviteDeps(world);
    const prepared = await prepareInvitation({ organizerId, email: " Beto@Exemplo.com " }, deps);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.value).toMatchObject({
      email: "beto@exemplo.com",
      inviterName: "Ana",
      organizerName: "Casa",
      resent: false,
    });
    const stored = world.store.invitations.find(
      (i) => i.invitationId === prepared.value.invitationId,
    );
    // Only the hash of the code is stored (NFR3.15); the link is valid for 7 days.
    expect(stored?.tokenHash).toBe(hashInviteCode(prepared.value.code));
    expect(JSON.stringify(stored)).not.toContain(prepared.value.code);
    expect((stored!.expiresAt.getTime() - stored!.sentAt.getTime()) / 86_400_000).toBe(7);
    expect(deps.takeQuota).toHaveBeenCalledWith({
      personId: ANA,
      organizerId,
      email: "beto@exemplo.com",
    });

    const { sent, mailer } = recordingMailer();
    const reportFailure = vi.fn(async () => {});
    const outcome = await deliverInvitation(prepared.value, {
      mailer,
      appOrigin: ORIGIN,
      reportFailure,
    });
    expect(outcome).toEqual({
      invitationId: prepared.value.invitationId,
      email: "beto@exemplo.com",
      resent: false,
      emailSent: true,
      // Intent 261220 (FR3.2, FR3.3): the same link of the email, once, for who invited.
      shareUrl: `${ORIGIN}/convite/${prepared.value.code}`,
      shareText: expect.stringContaining("Ana convidou você para o organizador Casa"),
    });
    expect(sent).toEqual([
      {
        to: "beto@exemplo.com",
        inviterName: "Ana",
        organizerName: "Casa",
        link: `${ORIGIN}/convite/${prepared.value.code}`,
      },
    ]);
    expect(reportFailure).not.toHaveBeenCalled();
  });

  it("keeps the invitation when the email fails, and reports only the kind (BR10.7, NFR13.10)", async () => {
    const { world, casa: organizerId } = await casa();
    const prepared = await prepareInvitation(
      { organizerId, email: "beto@exemplo.com" },
      inviteDeps(world),
    );
    if (!prepared.ok) throw new Error("setup failed");
    const { mailer } = recordingMailer({ ok: false, errorType: "SmtpTimeout" });
    const reportFailure = vi.fn(async () => {
      throw new Error("metric down");
    });
    const outcome = await deliverInvitation(prepared.value, {
      mailer,
      appOrigin: ORIGIN,
      reportFailure,
    });
    expect(outcome.emailSent).toBe(false);
    // Intent 261220 (FR3.5): the link still works, so it is offered to share.
    expect(outcome.shareUrl).toBe(`${ORIGIN}/convite/${prepared.value.code}`);
    expect(reportFailure).toHaveBeenCalledWith("SmtpTimeout");
    expect(world.store.invitations).toHaveLength(1);
  });

  it("refuses an invalid email and an active member's email, before taking the quota", async () => {
    const { world, casa: organizerId } = await casa();
    addMember(world, organizerId, BETO);
    const deps = inviteDeps(world);
    expect(await prepareInvitation({ organizerId, email: "beto@" }, deps)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "invitation.emailInvalid" },
    });
    expect(await prepareInvitation({ organizerId, email: PEOPLE[BETO].email }, deps)).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "invitation.alreadyMember" },
    });
    expect(deps.takeQuota).not.toHaveBeenCalled();
    expect(world.store.invitations).toEqual([]);
  });

  it("treats a second invitation to a pending email as a resend with a new link (BR10.2)", async () => {
    const { world, casa: organizerId } = await casa();
    const deps = inviteDeps(world);
    const first = await prepareInvitation({ organizerId, email: "beto@exemplo.com" }, deps);
    const second = await prepareInvitation({ organizerId, email: "beto@exemplo.com" }, deps);
    if (!first.ok || !second.ok) throw new Error("setup failed");
    expect(second.value).toMatchObject({ invitationId: first.value.invitationId, resent: true });
    expect(second.value.code).not.toBe(first.value.code);
    expect(world.store.invitations).toHaveLength(1);
    expect(world.store.invitations[0]?.tokenHash).toBe(hashInviteCode(second.value.code));
  });

  it("refuses above the limit and writes nothing (BR10.9)", async () => {
    const { world, casa: organizerId } = await casa();
    const deps = inviteDeps(
      world,
      ANA,
      vi.fn(async () => false),
    );
    expect(await prepareInvitation({ organizerId, email: "beto@exemplo.com" }, deps)).toEqual({
      ok: false,
      error: { code: "CONFLICT", reason: "invitation.limitReached" },
    });
    expect(world.store.invitations).toEqual([]);
  });

  it("answers a non-member NOT_FOUND and refuses the personal organizer (BR13.1, BR9.4)", async () => {
    const { world, casa: organizerId } = await casa();
    expect(
      await prepareInvitation({ organizerId, email: "x@exemplo.com" }, inviteDeps(world, CAIO)),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      await prepareInvitation(
        { organizerId: world.personalOf(ANA), email: "x@exemplo.com" },
        inviteDeps(world),
      ),
    ).toEqual({ ok: false, error: { code: "FORBIDDEN", reason: "organizer.personal" } });
  });

  it("lets any active member invite, in her own name (BR10.1)", async () => {
    const { world, casa: organizerId } = await casa();
    const betoMembership = addMember(world, organizerId, BETO);
    const prepared = await prepareInvitation(
      { organizerId, email: "caio@exemplo.com" },
      inviteDeps(world, BETO),
    );
    expect(prepared).toMatchObject({ ok: true, value: { inviterName: "Beto" } });
    expect(world.store.invitations[0]?.invitedByMembershipId).toBe(betoMembership);
  });
});

describe("prepareResend and cancelInvitation (BR10.2, BR10.3)", () => {
  async function invited() {
    const { world, casa: organizerId } = await casa();
    const prepared = await prepareInvitation(
      { organizerId, email: "beto@exemplo.com" },
      inviteDeps(world),
    );
    if (!prepared.ok) throw new Error("setup failed");
    return { world, organizerId, prepared: prepared.value };
  }

  it("renews the link and the deadline; the old code stops working", async () => {
    const { world, organizerId, prepared } = await invited();
    const resent = await prepareResend(
      { organizerId, invitationId: prepared.invitationId },
      inviteDeps(world),
    );
    if (!resent.ok) throw new Error("resend failed");
    expect(resent.value).toMatchObject({ invitationId: prepared.invitationId, resent: true });
    expect(world.store.invitations[0]?.tokenHash).not.toBe(hashInviteCode(prepared.code));
  });

  it("refuses a resend above the limit with the 10-minute message, and an unknown invitation", async () => {
    const { world, organizerId, prepared } = await invited();
    expect(
      await prepareResend(
        { organizerId, invitationId: prepared.invitationId },
        inviteDeps(
          world,
          ANA,
          vi.fn(async () => false),
        ),
      ),
    ).toEqual({ ok: false, error: { code: "CONFLICT", reason: "invitation.resendTooSoon" } });
    expect(
      await prepareResend({ organizerId, invitationId: crypto.randomUUID() }, inviteDeps(world)),
    ).toEqual({ ok: false, error: { code: "NOT_FOUND", reason: "invitation.not_found" } });
    expect(
      await prepareResend({ organizerId, invitationId: "x" }, inviteDeps(world)),
    ).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("cancels and deletes the invitation with its email; a non-member gets NOT_FOUND", async () => {
    const { world, organizerId, prepared } = await invited();
    expect(
      await cancelInvitation(
        { organizerId, invitationId: prepared.invitationId },
        { run: world.runFor(CAIO) },
      ),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      await cancelInvitation(
        { organizerId, invitationId: prepared.invitationId },
        { run: world.runFor(ANA) },
      ),
    ).toEqual({ ok: true, value: { invitationId: prepared.invitationId } });
    expect(world.store.invitations).toEqual([]);
    expect(
      await cancelInvitation(
        { organizerId, invitationId: prepared.invitationId },
        { run: world.runFor(ANA) },
      ),
    ).toEqual({ ok: false, error: { code: "NOT_FOUND", reason: "invitation.not_found" } });
  });
});

describe("openInvitation (F5, BR10.4, NFR3.15)", () => {
  it("answers the preview of a known code without counting it", async () => {
    const limits = limiter();
    const preview = vi.fn(async () => ({
      state: "valid" as const,
      organizerName: "Casa",
      inviterName: "Rafa",
    }));
    expect(await openInvitation(CODE, { limiter: limits, address: "a", preview })).toEqual({
      state: "valid",
      organizerName: "Casa",
      inviterName: "Rafa",
    });
    expect(preview).toHaveBeenCalledWith(hashInviteCode(CODE));
    expect(limits.recordUnknownInvite).not.toHaveBeenCalled();
  });

  it("counts unknown and malformed codes, and stops at the limit", async () => {
    const limits = limiter();
    const preview = vi.fn(async () => ({ state: "not_found" as const }));
    expect(await openInvitation(CODE, { limiter: limits, address: "a", preview })).toEqual({
      state: "not_found",
    });
    expect(await openInvitation("bad", { limiter: limits, address: "a", preview })).toEqual({
      state: "not_found",
    });
    expect(limits.recordUnknownInvite).toHaveBeenCalledTimes(2);
    expect(preview).toHaveBeenCalledTimes(1);
    expect(await openInvitation(CODE, { limiter: limiter(true), address: "a", preview })).toEqual({
      state: "rate_limited",
    });
  });
});

describe("acceptInvitation (F5, BR10.5)", () => {
  async function invitedBeto() {
    const { world, casa: organizerId } = await casa();
    const prepared = await prepareInvitation(
      { organizerId, email: "beto@exemplo.com" },
      inviteDeps(world),
    );
    if (!prepared.ok) throw new Error("setup failed");
    return { world, organizerId, code: prepared.value.code };
  }

  it("lets the invited person in and makes the organizer the current one", async () => {
    const { world, organizerId, code } = await invitedBeto();
    const limits = limiter();
    expect(
      await acceptInvitation(code, { run: world.runFor(BETO), limiter: limits, address: "a" }),
    ).toEqual({ outcome: "accepted", organizerId });
    expect(world.store.invitations).toEqual([]);
    expect(await world.runFor(BETO)((s) => s.port.getLastUsedOrganizer())).toEqual({
      ok: true,
      value: organizerId,
    });
  });

  it("keeps the invitation for another email and tells the invited email", async () => {
    const { world, code } = await invitedBeto();
    expect(
      await acceptInvitation(code, { run: world.runFor(CAIO), limiter: limiter(), address: "a" }),
    ).toEqual({ outcome: "other_email", invitedEmail: "beto@exemplo.com" });
    expect(world.store.invitations).toHaveLength(1);
  });

  it("only deletes the invitation of an active member and opens the organizer", async () => {
    const { world, organizerId, code } = await invitedBeto();
    addMember(world, organizerId, BETO);
    expect(
      await acceptInvitation(code, { run: world.runFor(BETO), limiter: limiter(), address: "a" }),
    ).toEqual({ outcome: "already_member", organizerId });
    expect(world.store.invitations).toEqual([]);
    expect(await world.runFor(BETO)((s) => s.port.getLastUsedOrganizer())).toEqual({
      ok: true,
      value: organizerId,
    });
  });

  it("answers expired for a link past its deadline (BR10.4)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const { world, code } = await invitedBeto();
      vi.setSystemTime(Date.now() + 8 * 86_400_000);
      expect(
        await acceptInvitation(code, { run: world.runFor(BETO), limiter: limiter(), address: "a" }),
      ).toEqual({ outcome: "expired" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts an unknown code and refuses at the limit", async () => {
    const { world } = await invitedBeto();
    const limits = limiter();
    expect(
      await acceptInvitation(CODE, { run: world.runFor(BETO), limiter: limits, address: "a" }),
    ).toEqual({ outcome: "not_found" });
    expect(limits.recordUnknownInvite).toHaveBeenCalledWith("a");
    expect(
      await acceptInvitation(CODE, {
        run: world.runFor(BETO),
        limiter: limiter(true),
        address: "a",
      }),
    ).toEqual({ outcome: "rate_limited" });
  });
});
