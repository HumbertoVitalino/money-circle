import { describe, expect, it } from "vitest";
import {
  INVITATION_TTL_DAYS,
  invitationExpiry,
  isInvitationExpired,
  validateInvitedEmail,
} from "./invitation";
import { generateInviteCode, hashInviteCode, isInviteCode } from "./invite-code";
import { checkPermission, EX_MEMBER_LABEL, membershipLabel } from "./membership";
import { sortForSwitcher } from "./organizer";
import { validateOrganizerName } from "./organizer-name";

describe("organizer name (BR9.1)", () => {
  it("is trimmed and accepted from 1 to 60 characters", () => {
    expect(validateOrganizerName("  Casa  ")).toEqual({ ok: true, value: "Casa" });
    expect(validateOrganizerName("ç".repeat(60))).toMatchObject({ ok: true });
  });

  it("refuses an empty name and one longer than 60 characters", () => {
    expect(validateOrganizerName("   ")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "organizer.nameRequired" },
    });
    expect(validateOrganizerName("x".repeat(61))).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "organizer.nameTooLong" },
    });
  });
});

describe("switcher order (BR9.2)", () => {
  it("puts the personal organizer first, then the shared ones by name", () => {
    const sorted = sortForSwitcher([
      { name: "Viagem", kind: "shared" as const },
      { name: "Pessoal", kind: "personal" as const },
      { name: "amigos", kind: "shared" as const },
      { name: "Casa", kind: "shared" as const },
    ]);
    expect(sorted.map((o) => o.name)).toEqual(["Pessoal", "amigos", "Casa", "Viagem"]);
  });
});

describe("who may do what (BR9.4, BR11.1, BR11.3)", () => {
  const owner = { role: "owner" as const, organizerKind: "shared" as const };
  const member = { role: "member" as const, organizerKind: "shared" as const };

  it("lets any active member invite, and only the owner remove and delete", () => {
    expect(checkPermission(member, "invite")).toEqual({ ok: true, value: undefined });
    expect(checkPermission(owner, "remove")).toMatchObject({ ok: true });
    expect(checkPermission(owner, "delete")).toMatchObject({ ok: true });
    for (const action of ["remove", "delete"] as const) {
      expect(checkPermission(member, action)).toEqual({
        ok: false,
        error: { code: "FORBIDDEN", reason: "membership.ownerOnly" },
      });
    }
  });

  it("lets a member leave, but not the owner", () => {
    expect(checkPermission(member, "leave")).toMatchObject({ ok: true });
    expect(checkPermission(owner, "leave")).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", reason: "membership.ownerCannotLeave" },
    });
  });

  it("never shares the personal organizer", () => {
    for (const action of ["invite", "leave", "remove", "delete"] as const) {
      expect(checkPermission({ role: "owner", organizerKind: "personal" }, action)).toEqual({
        ok: false,
        error: { code: "FORBIDDEN", reason: "organizer.personal" },
      });
    }
  });
});

describe("author label (BR11.6)", () => {
  it("shows the name of an active membership and ex-membro once it ended", () => {
    expect(membershipLabel({ status: "active", displayName: "Ana" })).toBe("Ana");
    expect(membershipLabel({ status: "ended", displayName: null })).toBe(EX_MEMBER_LABEL);
    expect(EX_MEMBER_LABEL).toBe("ex-membro");
  });
});

describe("invited email and deadline (BR10.1, BR10.4)", () => {
  it("is trimmed, put in lower case and validated", () => {
    expect(validateInvitedEmail("  Ana@Email.COM ")).toEqual({ ok: true, value: "ana@email.com" });
    for (const invalid of ["", "ana", "ana@", "ana@email", "a b@email.com"]) {
      expect(validateInvitedEmail(invalid)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", reason: "invitation.emailInvalid" },
      });
    }
  });

  it("expires 7 days after the last sending", () => {
    const sentAt = new Date("2026-11-20T12:00:00.000Z");
    expect(INVITATION_TTL_DAYS).toBe(7);
    expect(invitationExpiry(sentAt).toISOString()).toBe("2026-11-27T12:00:00.000Z");
    expect(isInvitationExpired(invitationExpiry(sentAt), new Date("2026-11-27T11:59:59Z"))).toBe(
      false,
    );
    expect(isInvitationExpired(invitationExpiry(sentAt), new Date("2026-11-27T12:00:00Z"))).toBe(
      true,
    );
  });
});

describe("invitation code (NFR3.15)", () => {
  it("has 256 bits from the cryptographic source, in base64url", () => {
    const sizes: number[] = [];
    const code = generateInviteCode((size) => {
      sizes.push(size);
      return Buffer.alloc(size, 0xfb);
    });
    expect(sizes).toEqual([32]);
    expect(code).toHaveLength(43);
    expect(isInviteCode(code)).toBe(true);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(generateInviteCode()).not.toBe(generateInviteCode());
  });

  it("is stored and compared only by its SHA-256", () => {
    const code = generateInviteCode();
    expect(hashInviteCode(code)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteCode(code)).toBe(hashInviteCode(code));
    expect(hashInviteCode(code)).not.toContain(code);
  });

  it("refuses anything that does not have the shape of a code", () => {
    for (const value of [null, "", "abc", "x".repeat(44), `${"a".repeat(42)}=`, 42]) {
      expect(isInviteCode(value)).toBe(false);
    }
  });
});
