import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, describe, expect, it } from "vitest";
import { currentVersions } from "@/account/legal/catalog";
import { handleSignIn, handleSignUp } from "@/app/(auth)/auth-handlers";
import { handleRequestRecovery } from "@/app/(auth)/recuperar-senha/recovery-handlers";
import {
  acceptPolicyFor,
  beforeYouStartFor,
  readPrivacyFor,
} from "@/app/_server/account-use-cases";
import { loadLegalDocuments } from "@/app/_server/legal-documents";
import { activateSignedInPerson } from "@/app/_server/use-cases";
import { handleGiveUpSignup } from "@/app/antes-de-comecar/before-you-start-handlers";
import { GET as confirmRoute } from "@/app/auth/confirmar/route";
import { finishGoogle } from "@/app/auth/google/google";
import { handleContinueRecovery } from "@/app/auth/recuperar/recovery-link";
import { handleSavePassword } from "@/app/nova-senha/new-password";
import {
  createMemoryCookieJar,
  type CookieJar,
  SESSION_META_COOKIE,
} from "@/platform/auth/cookies";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { closeDatabase } from "@/platform/db/client";
import { SessionRevokedError } from "@/platform/db/errors";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { proxy } from "@/proxy";
import { confirmationLinkFor, countMessagesTo, recoveryLinkFor } from "../../support/mail";
import { adminSql, createAuthUser, testAcceptance, uniqueEmail } from "../support/db";

// U7 server flows against the local Supabase (Step 8): Google return, confirmation with the
// current and an old acceptance, recovery, password change and "Não quero criar a conta".
// Nothing here reaches Google: the Google identity is created directly in the local Auth.
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const PASSWORD = "senha123abc";

const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: `test-${randomUUID()}`,
  correlationId: randomUUID(),
});

/** Opens a real device session for the person in a cookie jar, as the browser would hold it. */
async function signedInJar(email: string, password: string): Promise<CookieJar> {
  const jar = createMemoryCookieJar();
  const { error } = await createAuthClient(jar).auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed: ${error.message}`);
  return jar;
}

async function identityOf(jar: CookieJar): Promise<Identity> {
  const identity = await getIdentity(jar);
  if (!identity) throw new Error("no identity in the jar");
  return identity;
}

/** The proxy's answer to a GET of `path` with the jar's cookies. */
async function proxyGet(path: string, jar: CookieJar) {
  const cookie = jar
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  return proxy(new NextRequest(`${ORIGIN}${path}`, { headers: cookie ? { cookie } : {} }));
}

const pathOf = (response: Response) =>
  new URL(response.headers.get("location") ?? `${ORIGIN}/`).pathname;

afterAll(async () => {
  await closeDatabase();
});

describe("Google return (F2; BR21.6, BR21.7, BR21.25)", () => {
  it("keeps the same personId, ignores the form acceptance and leads to Antes de começar", async () => {
    const person = await createAuthUser("u7g", "Gabi");
    const current = currentVersions(new Date());
    // A form acceptance left in user_metadata (e.g. an old sign-up never confirmed).
    await admin`update auth.users set raw_user_meta_data = raw_user_meta_data || ${admin.json({
      accepted_policy_version: current.policyVersion,
      accepted_terms_version: current.termsVersion,
      accepted_at: new Date().toISOString(),
    })} where id = ${person.id}`;
    // The Google identity linked by the provider to the same verified email (BR21.7).
    await admin`insert into auth.identities
                  (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
                values (${`google-${randomUUID()}`}, ${person.id},
                        ${admin.json({ sub: randomUUID(), email: person.email, email_verified: true })},
                        'google', now(), now(), now())`;

    // The exchange itself is the provider's; here the session it would write is opened directly.
    const jar = await signedInJar(person.email, person.password);
    jar.set(SESSION_META_COOKIE, "from-another-session", { path: "/", maxAge: 60 });
    const exchanged = {
      auth: { exchangeCodeForSession: async () => ({ data: { session: {} }, error: null }) },
    } as unknown as SupabaseClient;
    const outcome = await finishGoogle(
      { code: "code_0123456789", error: null },
      { jar, client: exchanged },
    );
    // Intent 261206, U4: the landing is the panel (the proxy sends to Antes de começar first).
    expect(outcome).toEqual({ kind: "redirect", to: "/painel", outcome: "ok" });
    expect(jar.getAll().some((c) => c.name === SESSION_META_COOKIE)).toBe(false);

    const owners = await admin`select distinct user_id::text as id from auth.identities
                               where lower(email) = lower(${person.email})`;
    expect(owners).toEqual([{ id: person.id }]);
    const [state] = await admin`
      select (select count(*)::int from app.user_profile where person_id = ${person.id}) as profiles,
             (select count(*)::int from app.policy_acceptance where person_id = ${person.id}) as acceptances`;
    expect(state).toEqual({ profiles: 0, acceptances: 0 });

    expect(pathOf(await proxyGet("/inicio", jar))).toBe("/antes-de-comecar");

    const identity = await identityOf(jar);
    expect(identity.personId).toBe(person.id);
    const accepted = await acceptPolicyFor(identity, { ...current, accepted: true });
    expect(accepted).toEqual({ ok: true, value: { activated: true } });
    const [row] =
      await admin`select channel from app.policy_acceptance where person_id = ${person.id}`;
    expect(row?.channel).toBe("before-you-start");
  });
});

describe("confirmation with the form acceptance (F1; BR21.3, BR21.25)", () => {
  async function signUpAndLink(prefix: string) {
    const email = uniqueEmail(prefix);
    const state = await handleSignUp(
      { email, password: PASSWORD, displayName: "Cris", accepted: true },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    expect(state.status).toBe("sent");
    return { email, link: await confirmationLinkFor(email) };
  }

  it("activates with the current acceptance, channel signup-form", async () => {
    const { email, link } = await signUpAndLink("u7c");
    const response = await confirmRoute(new NextRequest(link));
    expect(pathOf(response)).toBe("/painel");
    const [row] = await admin`
      select a.channel, a.policy_version, p.activated_at is not null as activated
      from app.user_profile p join app.policy_acceptance a on a.person_id = p.person_id
      where p.email = ${email}`;
    expect(row).toEqual({
      channel: "signup-form",
      policy_version: currentVersions(new Date()).policyVersion,
      activated: true,
    });
  });

  it("does not activate with an acceptance of older versions", async () => {
    const { email, link } = await signUpAndLink("u7o");
    await admin`update auth.users
                set raw_user_meta_data = raw_user_meta_data || '{"accepted_policy_version":"2025-01-v0"}'::jsonb
                where email = ${email}`;
    const response = await confirmRoute(new NextRequest(link));
    expect(pathOf(response)).toBe("/painel");
    const [state] = await admin`
      select (select count(*)::int from app.user_profile where email = ${email}) as profiles,
             (select count(*)::int from app.policy_acceptance a join auth.users u on u.id = a.person_id
               where u.email = ${email}) as acceptances`;
    expect(state).toEqual({ profiles: 0, acceptances: 0 });
  });
});

describe("password recovery (F4; BR21.9–BR21.11)", () => {
  it("answers the same for an email with and without account, sending only to the account", async () => {
    const person = await createAuthUser("u7q");
    const unknown = uniqueEmail("u7none");
    const known = await handleRequestRecovery(
      { email: person.email },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    const none = await handleRequestRecovery(
      { email: unknown },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    expect(none.status).toBe(known.status);
    expect(none.message).toBe(known.message);
    await recoveryLinkFor(person.email);
    expect(await countMessagesTo(unknown)).toBe(0);
  });

  it("spends the link on Continuar, then answers 'já foi usado'; an unknown link 'expirou'", async () => {
    const person = await createAuthUser("u7r");
    await handleRequestRecovery(
      { email: person.email },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    const link = new URL(await recoveryLinkFor(person.email));
    expect(link.pathname).toBe("/auth/recuperar");
    const tokenHash = link.searchParams.get("token_hash");

    const jar = createMemoryCookieJar();
    expect(await handleContinueRecovery({ tokenHash }, { jar, meta: meta() })).toEqual({
      kind: "continue",
      redirectTo: "/nova-senha",
    });
    expect((await identityOf(jar)).personId).toBe(person.id);

    expect(
      await handleContinueRecovery({ tokenHash }, { jar: createMemoryCookieJar(), meta: meta() }),
    ).toEqual({ kind: "used" });
    expect(
      await handleContinueRecovery(
        { tokenHash: `pkce_${randomUUID().replaceAll("-", "")}` },
        { jar: createMemoryCookieJar(), meta: meta() },
      ),
    ).toEqual({ kind: "expired" });
    const marks = await admin`select token_hash_hmac from app.recovery_link_use`;
    for (const mark of marks) expect(String(mark.token_hash_hmac)).not.toContain(tokenHash ?? "-");
  });

  it("saves the new password and ends the sessions of the other devices only", async () => {
    const person = await createAuthUser("u7p");
    const laptop = await signedInJar(person.email, person.password);
    await handleRequestRecovery(
      { email: person.email },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    const tokenHash = new URL(await recoveryLinkFor(person.email)).searchParams.get("token_hash");
    const phone = createMemoryCookieJar();
    expect((await handleContinueRecovery({ tokenHash }, { jar: phone, meta: meta() })).kind).toBe(
      "continue",
    );

    const NEW = "novaSenha987";
    expect(await handleSavePassword({ password: NEW }, { jar: phone, meta: meta() })).toMatchObject(
      {
        status: "saved",
        message: "Senha alterada.",
      },
    );

    const phoneIdentity = await identityOf(phone);
    const sessions =
      await admin`select id::text as id from auth.sessions where user_id = ${person.id}`;
    expect(sessions).toEqual([{ id: phoneIdentity.sessionId }]);
    // The laptop's token signature is still valid until it expires, but its device session is
    // gone: no transaction of it reads or writes anything (NFR14.15).
    await expect(
      withPersonTransaction(await identityOf(laptop), (tx) => tx.execute(sql`select 1`)),
    ).rejects.toBeInstanceOf(SessionRevokedError);

    const old = await handleSignIn(
      { email: person.email, password: person.password },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    const renewed = await handleSignIn(
      { email: person.email, password: NEW },
      { jar: createMemoryCookieJar(), meta: meta() },
    );
    expect(old.status).toBe("wrong_credentials");
    expect(renewed.status).toBe("signed_in");
  });
});

describe("'Não quero criar a conta' (F3.5, BR21.24)", () => {
  it("removes a person without profile from Auth and clears the cookies", async () => {
    const person = await createAuthUser("u7n");
    const jar = await signedInJar(person.email, person.password);
    const identity = await identityOf(jar);
    expect(await handleGiveUpSignup({ meta: meta(), jar, identity })).toEqual({
      ok: true,
      value: { removed: true },
    });
    expect(await admin`select 1 from auth.users where id = ${person.id}`).toHaveLength(0);
    expect(jar.getAll().filter((c) => c.name.startsWith("sb-"))).toEqual([]);
  });

  it("refuses an activated person and keeps the account", async () => {
    const person = await createAuthUser("u7m");
    const jar = await signedInJar(person.email, person.password);
    const identity = await identityOf(jar);
    await activateSignedInPerson(identity, testAcceptance());
    expect(await handleGiveUpSignup({ meta: meta(), jar, identity })).toMatchObject({
      ok: false,
      kind: "forbidden",
      reason: "account.alreadyActivated",
    });
    expect(await admin`select 1 from auth.users where id = ${person.id}`).toHaveLength(1);
  });
});

// Found by e2e/u7: a Server Action redirect renders its target inside the action's response, so
// "Entrar" must itself choose "Antes de começar" while the acceptance is pending (BR21.4, BR21.25).
describe("landing after 'Entrar' (F3; BR21.4, BR21.25)", () => {
  const signIn = (person: { email: string; password: string }, extra = {}) =>
    handleSignIn(
      { email: person.email, password: person.password },
      { jar: createMemoryCookieJar(), meta: meta(), ...extra },
    );

  it("sends a person without profile to Antes de começar", async () => {
    const person = await createAuthUser("u7l");
    expect(await signIn(person)).toMatchObject({
      status: "signed_in",
      landing: "/antes-de-comecar",
    });
  });

  // Intent 261206, U4: the landing after 'Entrar' is the panel, no longer Início.
  it("sends a person with the current acceptance to the panel", async () => {
    const person = await createAuthUser("u7k");
    await activateSignedInPerson(
      await identityOf(await signedInJar(person.email, person.password)),
      testAcceptance(),
    );
    expect(await signIn(person)).toMatchObject({ status: "signed_in", landing: "/painel" });
  });

  it("sends a person whose acceptance is of older versions to Antes de começar", async () => {
    const person = await createAuthUser("u7j");
    await activateSignedInPerson(
      await identityOf(await signedInJar(person.email, person.password)),
      testAcceptance(),
    );
    await admin`update app.policy_acceptance set policy_version = 'old-v0', terms_version = 'old-v0'
                where person_id = ${person.id}`;
    expect(await signIn(person)).toMatchObject({
      status: "signed_in",
      landing: "/antes-de-comecar",
    });
  });

  it("falls back to the panel when the acceptance cannot be read; the proxy decides there", async () => {
    const person = await createAuthUser("u7i");
    const state = await signIn(person, {
      latestAcceptance: async () => {
        throw new Error("database unavailable");
      },
    });
    expect(state).toMatchObject({ status: "signed_in", landing: "/painel" });
  });
});

describe("response time of the U7 screens (NFR1.25)", () => {
  // In integration each screen answers in under 1 s (the homologação p95 is measured apart).
  const LIMIT_MS = 1_000;

  async function timed<T>(fn: () => Promise<T>): Promise<{ value: T; ms: number }> {
    const started = performance.now();
    const value = await fn();
    return { value, ms: performance.now() - started };
  }

  it("Antes de começar, T2, Criar nova senha and Privacidade e dados answer in under 1 s", async () => {
    const person = await createAuthUser("u7t");

    const beforeYouStart = await timed(() =>
      Promise.all([beforeYouStartFor(person), loadLegalDocuments()]),
    );
    expect(beforeYouStart.value[0]).toEqual({ hasProfile: false });

    const privacy = await timed(() => readPrivacyFor(person));
    expect(privacy.value.ok).toBe(true);

    const sendLink = await timed(() =>
      handleRequestRecovery(
        { email: person.email },
        { jar: createMemoryCookieJar(), meta: meta() },
      ),
    );
    expect(sendLink.value.status).toBe("sent");

    const tokenHash = new URL(await recoveryLinkFor(person.email)).searchParams.get("token_hash");
    const device = createMemoryCookieJar();
    expect((await handleContinueRecovery({ tokenHash }, { jar: device, meta: meta() })).kind).toBe(
      "continue",
    );
    const savePassword = await timed(() =>
      handleSavePassword({ password: "outraSenha456" }, { jar: device, meta: meta() }),
    );
    expect(savePassword.value).toMatchObject({ status: "saved" });

    const timings = { beforeYouStart, privacy, sendLink, savePassword };
    for (const [screen, { ms }] of Object.entries(timings)) {
      expect(ms, `${screen} took ${Math.round(ms)} ms`).toBeLessThan(LIMIT_MS);
    }
  });
});
