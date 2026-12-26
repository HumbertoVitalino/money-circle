import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleCancelInvitation,
  handleCreateOrganizer,
  handleDeleteOrganizer,
  handleInvite,
  handleLeaveOrganizer,
  handleRemoveMember,
  handleResend,
  handleSwitchOrganizer,
} from "@/app/(app)/organizer-handlers";
import { handleSignUp } from "@/app/(auth)/auth-handlers";
import { checkEmailHealth, HEALTH_TOKEN_HEADER } from "@/app/api/saude/email/email-health";
import { GET as emailHealthRoute } from "@/app/api/saude/email/route";
import { GET as inviteConfirmRoute } from "@/app/auth/confirmar/convite/[codigo]/route";
import { GET as openRoute } from "@/app/convite/[codigo]/route";
import { handleAcceptInvitation } from "@/app/convite/invite-handlers";
import { INVITE_COOKIE } from "@/app/convite/invite-cookie";
import { loadCurrentMembers, openInvitationFor } from "@/app/_server/organizer-use-cases";
import { activateSignedInPerson, loadHome, recordExpense } from "@/app/_server/use-cases";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, createAuthUser, testAcceptance } from "../support/db";
import { invitationLinkFor } from "../../support/mail";

// The U3 actions, routes and checks of the server against the local Supabase and its mail
// catcher: origin, session, invalid input, the invitation cookie and headers, the SMTP health
// check, and logs and metrics without personal data (NFR13.8, NFR13.9, NFR14.4).
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const ORGANIZER_NAME = `Casa ${randomUUID().slice(0, 8)}`;

const meta = (origin: string | null = ORIGIN, address = `test-${randomUUID()}`) => ({
  origin,
  address,
  correlationId: randomUUID(),
});

async function activatedPerson(name: string): Promise<Identity> {
  const person = await createAuthUser(name.toLowerCase(), name);
  const identity = {
    personId: person.id,
    sessionId: person.sessionId,
    verifiedEmail: person.email,
    displayName: name,
  };
  await activateSignedInPerson(identity, testAcceptance());
  return identity;
}

const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: meta(origin),
  identity,
});

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  const write = process.stdout.write.bind(process.stdout);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk, ...rest) => {
    lines.push(String(chunk));
    return write(chunk, ...(rest as []));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await closeDatabase();
});

async function casaOf(owner: Identity): Promise<string> {
  const created = await handleCreateOrganizer({ name: ORGANIZER_NAME }, deps(owner));
  if (!created.ok) throw new Error(`create failed: ${created.message}`);
  return created.value.organizerId;
}

/** Follows the email link through /convite/<código> and returns the cookie jar it leaves. */
async function openLink(link: string) {
  const url = new URL(link);
  const code = url.pathname.split("/").at(-1)!;
  const response = await openRoute(new NextRequest(url), {
    params: Promise.resolve({ codigo: code }),
  });
  const cookie = response.cookies.get(INVITE_COOKIE);
  return {
    response,
    code,
    jar: createMemoryCookieJar(cookie ? [{ name: INVITE_COOKIE, value: cookie.value }] : []),
  };
}

describe("invite, open, accept and the author in the list (F1, F4, F5, F10)", () => {
  it("goes from the invitation email to the shared organizer, with the author in the list", async () => {
    const ana = await activatedPerson("Ana");
    const beto = await activatedPerson("Beto");
    const organizerId = await casaOf(ana);

    const invited = await handleInvite(
      { organizerId, email: beto.verifiedEmail.toUpperCase() },
      deps(ana),
    );
    expect(invited).toMatchObject({
      ok: true,
      value: { email: beto.verifiedEmail, emailSent: true, resent: false },
    });
    const link = await invitationLinkFor(beto.verifiedEmail);
    expect(link.startsWith(`${ORIGIN}/convite/`)).toBe(true);
    // Intent 261220 (FR3.2): the answer carries the link of the email, for who invited.
    expect(invited.ok && invited.value.shareUrl).toBe(link);

    const { response, code, jar } = await openLink(link);
    expect(response.status).toBe(303);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/convite");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("no-store");
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/invite_code=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=3600/i);

    // Before a session, the banner names (never the email).
    expect(await openInvitationFor(code, `test-${randomUUID()}`)).toEqual({
      state: "valid",
      organizerName: ORGANIZER_NAME,
      inviterName: "Ana",
    });

    const accepted = await handleAcceptInvitation({ meta: meta(), identity: beto, jar });
    expect(accepted).toEqual({ outcome: "accepted", organizerId });
    expect(jar.written.at(-1)).toMatchObject({
      name: INVITE_COOKIE,
      value: "",
      options: { maxAge: 0 },
    });

    const home = await loadHome(beto);
    expect(home.ok && home.value.organizer).toMatchObject({ organizerId, kind: "shared" });
    expect(home.ok && home.value.organizers?.map((o) => o.kind)).toEqual(["personal", "shared"]);
    const [category] = await admin`select id from app.category
                                   where organizer_id = ${organizerId} and kind = 'expense' limit 1`;
    await recordExpense(beto, {
      organizerId,
      amountCents: 4_200,
      categoryId: category!.id as string,
      idempotencyKey: randomUUID(),
    });
    await handleSwitchOrganizer({ organizerId }, deps(ana));
    const anaHome = await loadHome(ana);
    expect(anaHome.ok && anaHome.value.page.items[0]?.author).toBe("Beto");

    expect(await handleLeaveOrganizer({ organizerId }, deps(beto))).toMatchObject({ ok: true });
    const after = await loadHome(ana);
    expect(after.ok && after.value.page.items[0]?.author).toBe("ex-membro");
    const betoHome = await loadHome(beto);
    expect(betoHome.ok && betoHome.value.organizer.kind).toBe("personal");

    // The logs of the whole flow carry no email, organizer name or code (NFR13.8).
    const logged = lines.join("");
    for (const secret of [beto.verifiedEmail, ORGANIZER_NAME, code])
      expect(logged).not.toContain(secret);
    await vi.waitFor(async () => {
      const metrics = await admin<{ route: string }[]>`
        select distinct route from private.request_metric
        where route like 'organizer.%' or route like 'invitation.%' or route like 'membership.%'`;
      expect(metrics.map((m) => m.route)).toEqual(
        expect.arrayContaining([
          "organizer.create",
          "organizer.switch",
          "invitation.create",
          "invitation.open",
          "invitation.accept",
          "membership.leave",
        ]),
      );
    });
  });

  it("refuses the invitation for another email and keeps the cookie", async () => {
    const ana = await activatedPerson("Ana");
    const beto = await activatedPerson("Beto");
    const caio = await activatedPerson("Caio");
    const organizerId = await casaOf(ana);
    const invited = await handleInvite({ organizerId, email: beto.verifiedEmail }, deps(ana));
    if (!invited.ok) throw new Error(invited.message);
    // Intent 261220 (FR3.4): the shared link, passed on to someone else, lets nobody else in.
    const { jar } = await openLink(invited.value.shareUrl);
    expect(await handleAcceptInvitation({ meta: meta(), identity: caio, jar })).toEqual({
      outcome: "other_email",
      invitedEmail: beto.verifiedEmail,
    });
    expect(jar.written).toEqual([]);
    expect(
      await admin`select 1 from app.membership
                  where organizer_id = ${organizerId} and person_id = ${caio.personId}`,
    ).toHaveLength(0);
    // The same cookie lets the right account in afterwards (FR4.5).
    expect(await handleAcceptInvitation({ meta: meta(), identity: beto, jar })).toEqual({
      outcome: "accepted",
      organizerId,
    });
  });

  it("answers an invite to a member with her email and a resend and cancel in the Members tab", async () => {
    const ana = await activatedPerson("Ana");
    const beto = await activatedPerson("Beto");
    const organizerId = await casaOf(ana);
    expect(await handleInvite({ organizerId, email: ana.verifiedEmail }, deps(ana))).toEqual({
      ok: false,
      kind: "conflict",
      reason: "invitation.alreadyMember",
      message: `${ana.verifiedEmail} já participa deste organizador`,
    });
    const invited = await handleInvite({ organizerId, email: beto.verifiedEmail }, deps(ana));
    const invitationId = invited.ok ? invited.value.invitationId : "";
    // Within 10 minutes the same invitation is not sent again (BR10.9).
    expect(await handleResend({ organizerId, invitationId }, deps(ana))).toMatchObject({
      ok: false,
      kind: "rate_limited",
      message: "Espere alguns minutos para reenviar.",
    });
    const members = await loadCurrentMembers(ana);
    expect(members.ok && members.value.invitations.map((i) => i.email)).toEqual([
      beto.verifiedEmail,
    ]);
    expect(members.ok && members.value.deleteImpact).toEqual({
      transactionCount: 0,
      memberCount: 0,
    });
    expect(await handleCancelInvitation({ organizerId, invitationId }, deps(ana))).toMatchObject({
      ok: true,
    });
    expect(await admin`select 1 from app.invitation where id = ${invitationId}`).toHaveLength(0);
  });

  it("keeps the invitation when the email cannot be sent, and measures invitation.email_failed", async () => {
    const ana = await activatedPerson("Ana");
    const organizerId = await casaOf(ana);
    vi.stubEnv("SMTP_PORT", "1");
    const email = `sem-email-${randomUUID()}@teste.local`;
    const answer = await handleInvite({ organizerId, email }, deps(ana));
    expect(answer).toMatchObject({ ok: true, value: { email, emailSent: false } });
    // Intent 261220 (FR3.5, NFR2): the link is still answered, and its code is in no line.
    const code = answer.ok ? answer.value.shareUrl.split("/").at(-1)! : "";
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(lines.join("")).not.toContain(code);
    expect(await admin`select 1 from app.invitation where invited_email = ${email}`).toHaveLength(
      1,
    );
    const failure = lines
      .map((line) => line.trim())
      .find((line) => line.includes("invitation.email_failed"));
    expect(JSON.parse(failure!)).toMatchObject({
      route: "invitation.email_failed",
      outcome: "email_failed",
      errorType: expect.stringMatching(/^Smtp/),
    });
    expect(failure).not.toContain(email);
    await vi.waitFor(async () => {
      const rows = await admin`select outcome from private.request_metric
                               where route = 'invitation.email_failed'`;
      expect(rows.map((r) => r.outcome)).toContain("email_failed");
    });
  });
});

describe("origin, session, roles and input (NFR14.4, BR11.1, BR13.1)", () => {
  it("refuses another origin and a missing session with no effect", async () => {
    const ana = await activatedPerson("Ana");
    const organizerId = await casaOf(ana);
    const before =
      await admin`select id, role, status from app.membership where organizer_id = ${organizerId}`;
    const input = {
      organizerId,
      membershipId: randomUUID(),
      invitationId: randomUUID(),
      email: "x@teste.local",
      name: "X",
    };
    for (const handler of [
      handleCreateOrganizer,
      handleSwitchOrganizer,
      handleDeleteOrganizer,
      handleLeaveOrganizer,
      handleRemoveMember,
      handleInvite,
      handleResend,
      handleCancelInvitation,
    ] as const) {
      for (const origin of ["https://evil.example", null]) {
        expect(await handler(input, deps(ana, origin))).toMatchObject({
          ok: false,
          kind: "forbidden",
        });
      }
      expect(await handler(input, deps(null))).toMatchObject({
        ok: false,
        kind: "unauthenticated",
      });
    }
    const jar = createMemoryCookieJar([{ name: INVITE_COOKIE, value: "a".repeat(43) }]);
    expect(
      await handleAcceptInvitation({ meta: meta("https://evil.example"), identity: ana, jar }),
    ).toEqual({
      outcome: "forbidden",
    });
    expect(await handleAcceptInvitation({ meta: meta(), identity: null, jar })).toEqual({
      outcome: "unauthenticated",
    });
    expect(
      await admin`select id, role, status from app.membership where organizer_id = ${organizerId}`,
    ).toEqual(before);
    expect(
      await admin`select 1 from app.invitation where organizer_id = ${organizerId}`,
    ).toHaveLength(0);
  });

  it("refuses an invalid input before the domain", async () => {
    const ana = await activatedPerson("Ana");
    for (const [handler, input] of [
      [handleCreateOrganizer, { name: 42 }],
      [handleSwitchOrganizer, { organizerId: "x" }],
      [handleRemoveMember, { organizerId: randomUUID(), membershipId: "x" }],
      [handleInvite, { organizerId: randomUUID(), email: "x".repeat(2_000) }],
    ] as const) {
      expect(await handler(input as never, deps(ana))).toEqual({
        ok: false,
        kind: "validation",
        reason: "input",
        message: "Confira os dados e tente de novo.",
      });
    }
    expect(await handleCreateOrganizer({ name: "  " }, deps(ana))).toMatchObject({
      ok: false,
      kind: "validation",
      message: "Dê um nome ao organizador",
    });
  });

  it("answers FORBIDDEN to a member without the role and NOT_FOUND to a non-member", async () => {
    const ana = await activatedPerson("Ana");
    const beto = await activatedPerson("Beto");
    const caio = await activatedPerson("Caio");
    const organizerId = await casaOf(ana);
    await admin`insert into app.membership (organizer_id, person_id, role, status)
                values (${organizerId}, ${beto.personId}, 'member', 'active')`;
    expect(await handleDeleteOrganizer({ organizerId }, deps(beto))).toMatchObject({
      ok: false,
      kind: "forbidden",
      message: "Só a dona do organizador pode fazer isso.",
    });
    expect(await handleLeaveOrganizer({ organizerId }, deps(ana))).toMatchObject({
      ok: false,
      kind: "forbidden",
      message: "Para sair, apague o organizador.",
    });
    for (const handler of [
      handleDeleteOrganizer,
      handleLeaveOrganizer,
      handleSwitchOrganizer,
    ] as const) {
      expect(await handler({ organizerId }, deps(caio))).toMatchObject({
        ok: false,
        kind: "not_found",
      });
    }
    expect(await handleInvite({ organizerId, email: "x@teste.local" }, deps(caio))).toMatchObject({
      ok: false,
      kind: "not_found",
    });
    // The owner deletes it; no transaction was recorded, so nothing blocks it until U4.
    expect(await handleDeleteOrganizer({ organizerId }, deps(ana))).toMatchObject({ ok: true });
    expect(await admin`select 1 from app.organizer where id = ${organizerId}`).toHaveLength(0);
  });
});

describe("links and checks", () => {
  it("counts unknown invitation codes by address and refuses after 20 (NFR3.15)", async () => {
    const address = `brute-${randomUUID()}`;
    for (let i = 0; i < 20; i += 1) {
      expect(
        await openInvitationFor(randomUUID().replaceAll("-", "").padEnd(43, "x"), address),
      ).toEqual({
        state: "not_found",
      });
    }
    expect(await openInvitationFor("a".repeat(43), address)).toEqual({ state: "rate_limited" });
    expect(await openInvitationFor("a".repeat(43), `other-${randomUUID()}`)).toEqual({
      state: "not_found",
    });
  });

  it("clears the cookie for a malformed link and keeps no code in the address", async () => {
    const response = await openRoute(new NextRequest(`${ORIGIN}/convite/abc`), {
      params: Promise.resolve({ codigo: "abc" }),
    });
    expect(response.status).toBe(303);
    expect(response.headers.get("set-cookie")).toMatch(/invite_code=;.*Max-Age=0/i);
  });

  it("brings a sign-up made while following an invitation back to it (BR10.6)", async () => {
    const code = "b".repeat(43);
    const calls: { options?: { emailRedirectTo?: string } }[] = [];
    const client = {
      auth: {
        signUp: async (input: { options?: { emailRedirectTo?: string } }) => {
          calls.push(input);
          return { data: {}, error: null };
        },
      },
    } as never;
    const state = await handleSignUp(
      { email: "nova@teste.local", password: "Senha1234", displayName: "Nova", accepted: true },
      {
        jar: createMemoryCookieJar(),
        meta: meta(),
        client,
        inviteCode: code,
        limiter: { allowSignUp: async () => true } as never,
      },
    );
    expect(state.status).toBe("sent");
    expect(calls[0]?.options?.emailRedirectTo).toBe(`${ORIGIN}/auth/confirmar/convite/${code}`);

    // An invalid confirmation still goes to "Entrar", never to the invitation.
    const response = await inviteConfirmRoute(
      new NextRequest(
        `${ORIGIN}/auth/confirmar/convite/${code}?token_hash=xxxxxxxxxxxx&type=email`,
      ),
      { params: Promise.resolve({ codigo: code }) },
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(/\/entrar\?link=(invalido|indisponivel)$/);
  });

  it("checks the SMTP only with the token, and answers only ok or indisponível", async () => {
    const token = process.env.HEALTH_CHECK_TOKEN!;
    const ask = (header?: string) =>
      emailHealthRoute(
        new NextRequest(`${ORIGIN}/api/saude/email`, {
          headers: header ? { [HEALTH_TOKEN_HEADER]: header } : {},
        }),
      );
    const ok = await ask(token);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ status: "ok" });
    for (const header of [undefined, "wrong", `${token}x`]) {
      const refused = await ask(header);
      expect(refused.status).toBe(401);
      expect(await refused.json()).toEqual({ status: "não autorizado" });
    }
    expect(await checkEmailHealth(token, { expected: token, verify: async () => false })).toEqual({
      status: 503,
      body: { status: "indisponível" },
    });
    expect(
      await checkEmailHealth("x".repeat(40), { expected: undefined, verify: async () => true }),
    ).toMatchObject({ status: 401 });
    expect(lines.join("")).not.toContain(token);
  });
});
