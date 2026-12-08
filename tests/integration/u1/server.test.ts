import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { activatePerson } from "@/account/application/activate-person";
import { createPolicyAcceptanceRepository } from "@/account/infrastructure/policy-acceptance-repository";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import {
  handleLoadMore,
  handleRecordTransaction,
  handleRetryActivation,
} from "@/app/(app)/app-handlers";
import { handleResend, handleSignIn, handleSignUp } from "@/app/(auth)/auth-handlers";
import { AUTH_MESSAGES } from "@/app/(auth)/messages";
import { activateSignedInPerson, loadHome, loadProfile } from "@/app/_server/use-cases";
import { GET as healthRoute } from "@/app/api/saude/route";
import { checkHealth } from "@/app/api/saude/health";
import { GET as confirmRoute } from "@/app/auth/confirmar/route";
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { onAccountActivated } from "@/organizers/application/on-account-activated";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase, createDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { withServerCall } from "@/platform/db/server-call";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { confirmationLinkFor, countMessagesTo } from "../../support/mail";
import { adminSql, createAuthUser, testAcceptance, uniqueEmail } from "../support/db";

// Server actions, routes and platform against the local Supabase (Step 12).
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const PASSWORD = "senha123abc";

function meta(address = `test-${randomUUID()}`, origin: string | null = ORIGIN) {
  return { origin, address, correlationId: randomUUID() };
}

function deps(address?: string, origin?: string | null) {
  return {
    jar: createMemoryCookieJar(),
    meta: meta(address, origin),
  };
}

async function activatedPerson(
  prefix: string,
): Promise<Identity & { organizerId: string; categoryId: string }> {
  const person = await createAuthUser(prefix, prefix.toUpperCase());
  const identity = {
    personId: person.id,
    sessionId: person.sessionId,
    verifiedEmail: person.email,
    displayName: prefix,
  };
  await activateSignedInPerson(identity, testAcceptance());
  const [row] = await admin`
    select o.id as organizer_id, c.id as category_id from app.organizer o
    join app.category c on c.organizer_id = o.id and c.name = 'Alimentação' and c.kind = 'expense'
    where o.personal_owner_id = ${person.id}`;
  return { ...identity, organizerId: row?.organizer_id, categoryId: row?.category_id };
}

afterAll(async () => {
  await closeDatabase();
});

describe("sign-up and sign-in never reveal an account (AC1.1.3, BR1.4, BR1.7)", () => {
  const email = uniqueEmail("a");

  it("answers the same to a new and to an existing email", async () => {
    const first = await handleSignUp(
      { email, password: PASSWORD, displayName: "Ana", accepted: true },
      deps(),
    );
    const second = await handleSignUp(
      { email, password: "outra123senha", displayName: "Outra", accepted: true },
      deps(),
    );
    expect(first).toMatchObject({ status: "sent", message: AUTH_MESSAGES.sent });
    expect({ status: second.status, message: second.message }).toEqual({
      status: first.status,
      message: first.message,
    });
  });

  it("answers the same to an unknown email and to a wrong password", async () => {
    const unknown = await handleSignIn({ email: uniqueEmail("x"), password: PASSWORD }, deps());
    const wrong = await handleSignIn({ email, password: "errada123" }, deps());
    expect(unknown).toMatchObject({
      status: "wrong_credentials",
      message: "Email ou senha incorretos.",
    });
    expect(wrong.status).toBe(unknown.status);
    expect(wrong.message).toBe(unknown.message);
  });

  it("refuses an unconfirmed email with the right password (AC1.1.2)", async () => {
    const state = await handleSignIn({ email, password: PASSWORD }, deps());
    expect(state).toMatchObject({
      status: "unconfirmed",
      message: "Confirme seu email para entrar.",
    });
  });

  it("validates the fields and keeps what was typed, never the password", async () => {
    const state = await handleSignUp(
      { email: "ana@", password: "curta", displayName: " " },
      deps(),
    );
    expect(state.status).toBe("invalid");
    expect(state.fieldErrors).toEqual({
      email: "Digite um email válido",
      password: "A senha precisa ter pelo menos 8 caracteres, com letras e números",
      displayName: "Diga como você quer ser chamado",
      // U7 (BR21.2): the box was not ticked.
      accepted: "Para criar a conta, aceite a política de privacidade e os termos de uso.",
    });
    expect(state.values).toEqual({ email: "ana@", displayName: " " });
    expect(JSON.stringify(state)).not.toContain("curta");
  });
});

describe("confirmation link (R-08, AC1.1.1, AC1.5.1)", () => {
  const email = uniqueEmail("c");
  let link = "";

  beforeAll(async () => {
    await handleSignUp({ email, password: PASSWORD, displayName: "Cris", accepted: true }, deps());
    link = await confirmationLinkFor(email);
  });

  it("confirms without the sign-up cookie, opens the session and prepares the space", async () => {
    expect(new URL(link).pathname).toBe("/auth/confirmar");
    const response = await confirmRoute(new NextRequest(link));
    expect(response.status).toBe(303);
    // Intent 261206, U4: the landing after the confirmation is the panel.
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/painel");
    const cookies = response.headers.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) {
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Secure/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//i);
    }
    const [space] = await admin`
      select p.display_name, p.activated_at is not null as activated, o.name, o.kind,
             (select count(*)::int from app.membership m where m.organizer_id = o.id and m.role = 'owner') as owners,
             (select count(*)::int from app.category c where c.organizer_id = o.id) as categories
      from app.user_profile p join app.organizer o on o.personal_owner_id = p.person_id
      where p.email = ${email}`;
    expect(space).toEqual({
      display_name: "Cris",
      activated: true,
      name: "Pessoal",
      kind: "personal",
      owners: 1,
      // Intent 261206 (BR4.1): the 10 expense categories, no income ones.
      categories: 10,
    });
  });

  it("refuses the same link twice", async () => {
    const response = await confirmRoute(new NextRequest(link));
    expect(response.headers.get("location")).toContain("/entrar?link=invalido");
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses a malformed link without calling the provider", async () => {
    const response = await confirmRoute(
      new NextRequest(`${ORIGIN}/auth/confirmar?token_hash=x&type=recovery`),
    );
    expect(response.headers.get("location")).toContain("/entrar?link=invalido");
  });

  it("signs in after the confirmation without creating a second space (AC1.5.2)", async () => {
    const state = await handleSignIn({ email, password: PASSWORD }, deps());
    expect(state).toMatchObject({ status: "signed_in" });
    const organizers = await admin`
      select 1 from app.organizer o join app.user_profile p on p.person_id = o.personal_owner_id where p.email = ${email}`;
    expect(organizers).toHaveLength(1);
  });
});

describe("rate limits (NFR3.7)", () => {
  it("blocks the 6th sign-in after 5 failures of the same email and address", async () => {
    const person = await createAuthUser("r");
    const address = `addr-${randomUUID()}`;
    for (let i = 0; i < 5; i += 1) {
      expect(
        (await handleSignIn({ email: person.email, password: "errada123" }, deps(address))).status,
      ).toBe("wrong_credentials");
    }
    const blocked = await handleSignIn(
      { email: person.email, password: person.password },
      deps(address),
    );
    expect(blocked).toMatchObject({
      status: "rate_limited",
      message: "Muitas tentativas. Tente de novo em alguns minutos.",
    });
    // From another address the person still signs in (no lock-out by third parties).
    const other = await handleSignIn(
      { email: person.email, password: person.password },
      deps(`addr-${randomUUID()}`),
    );
    expect(other.status).toBe("signed_in");
  });

  it("allows one resend of the link per email every 60 s", async () => {
    const email = uniqueEmail("s");
    await handleSignUp({ email, password: PASSWORD, displayName: "Sara", accepted: true }, deps());
    await confirmationLinkFor(email, 1);
    // The local provider keeps 1 s between two emails to the same address (max_frequency).
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    const first = await handleResend({ email }, deps());
    const second = await handleResend({ email }, deps());
    expect(first).toMatchObject({ status: "resent" });
    expect(second).toMatchObject({ status: "rate_limited" });
    await confirmationLinkFor(email, 2);
    expect(await countMessagesTo(email)).toBe(2);
  });

  it("keeps only hashes in the attempts table", async () => {
    const rows = await admin`select key_hash from private.auth_attempt`;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.key_hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("forged requests (NFR14.2)", () => {
  it("refuses a sign-up from another origin with no effect", async () => {
    const email = uniqueEmail("f");
    const state = await handleSignUp(
      { email, password: PASSWORD, displayName: "F", accepted: true },
      deps(undefined, "https://evil.example"),
    );
    expect(state.status).toBe("forbidden");
    expect(await admin`select 1 from auth.users where email = ${email}`).toHaveLength(0);
  });

  it("refuses a record from another origin with no effect", async () => {
    const ana = await activatedPerson("o");
    const result = await handleRecordTransaction(
      {
        organizerId: ana.organizerId,
        amountCents: 5000,
        categoryId: ana.categoryId,
        idempotencyKey: randomUUID(),
      },
      { meta: meta(undefined, "https://evil.example"), identity: ana },
    );
    expect(result).toMatchObject({ ok: false, kind: "forbidden" });
    expect(
      await admin`select 1 from app.transaction where organizer_id = ${ana.organizerId}`,
    ).toHaveLength(0);
  });
});

describe("recordTransaction (F4, AC4.8.1, AC4.8.3)", () => {
  it("records for the member and returns the row for the list", async () => {
    const ana = await activatedPerson("m");
    const result = await handleRecordTransaction(
      {
        organizerId: ana.organizerId,
        amountCents: 5000,
        categoryId: ana.categoryId,
        idempotencyKey: randomUUID(),
      },
      { meta: meta(), identity: ana },
    );
    expect(result).toMatchObject({
      ok: true,
      value: { amountCents: 5000, categoryName: "Alimentação" },
    });
    await vi.waitFor(async () => {
      const metrics =
        // U4 logs the record as transaction.record (NFR13.11).
        await admin`select outcome from private.request_metric where route = 'transaction.record'`;
      expect(metrics.map((m) => m.outcome)).toContain("ok");
    });
  });

  it("answers NOT_FOUND to a non-member and writes nothing", async () => {
    const ana = await activatedPerson("n");
    const beto = await activatedPerson("b");
    const result = await handleRecordTransaction(
      {
        organizerId: ana.organizerId,
        amountCents: 5000,
        categoryId: ana.categoryId,
        idempotencyKey: randomUUID(),
      },
      { meta: meta(), identity: beto },
    );
    expect(result).toEqual({
      ok: false,
      kind: "not_found",
      reason: "organizer.not_found",
      message: "Não encontrado.",
    });
    expect(
      await admin`select 1 from app.transaction where organizer_id = ${ana.organizerId}`,
    ).toHaveLength(0);
  });

  it("refuses a malformed input and a missing session", async () => {
    const ana = await activatedPerson("v");
    expect(
      await handleRecordTransaction({ organizerId: "x" }, { meta: meta(), identity: ana }),
    ).toMatchObject({
      ok: false,
      kind: "validation",
    });
    expect(
      await handleRecordTransaction(
        {
          organizerId: ana.organizerId,
          amountCents: 1,
          categoryId: ana.categoryId,
          idempotencyKey: randomUUID(),
        },
        { meta: meta(), identity: null },
      ),
    ).toMatchObject({ ok: false, kind: "unauthenticated" });
  });

  it("answers an unexpected failure with the generic message and the correlation id only (NFR13.2)", async () => {
    const ana = await activatedPerson("u");
    const original = process.env.DATABASE_URL;
    await closeDatabase();
    process.env.DATABASE_URL = "postgresql://app_server:wrong@127.0.0.1:1/postgres";
    try {
      const requestMeta = meta();
      const result = await handleRecordTransaction(
        {
          organizerId: ana.organizerId,
          amountCents: 5000,
          categoryId: ana.categoryId,
          idempotencyKey: randomUUID(),
        },
        { meta: requestMeta, identity: ana },
      );
      expect(result).toEqual({
        ok: false,
        kind: "unexpected",
        message: "Algo deu errado. Tente de novo.",
        correlationId: requestMeta.correlationId,
      });
    } finally {
      await closeDatabase();
      process.env.DATABASE_URL = original;
    }
  });
});

describe("activation is all or nothing (NFR9.3)", () => {
  it("leaves no profile nor space when Categories fails, and the next activation creates everything", async () => {
    const person = await createAuthUser("t");
    const identity = {
      personId: person.id,
      sessionId: person.sessionId,
      verifiedEmail: person.email,
      displayName: "Teo",
    };
    const failingBus = createEventBus<PersonTx>([
      subscribe<PersonTx, "AccountActivated">(
        "AccountActivated",
        "Organizers (U1)",
        (event, { tx, publish }) =>
          onAccountActivated(event, {
            organizers: createOrganizerRepository(tx),
            memberships: createMembershipRepository(tx),
            publish,
          }),
      ),
      subscribe<PersonTx, "OrganizerCreated">(
        "OrganizerCreated",
        "Categories (U1)",
        async (event, { tx }) => {
          await onOrganizerCreated(event, { categories: createCategoryRepository(tx) });
          throw new Error("categories failed");
        },
      ),
    ]);
    await expect(
      withPersonTransaction(person, (tx) =>
        activatePerson(identity, testAcceptance(), {
          profiles: createUserProfileRepository(tx),
          acceptances: createPolicyAcceptanceRepository(tx),
          publish: (event) => failingBus.publish(tx, event),
        }),
      ),
    ).rejects.toThrow("categories failed");
    expect(await admin`select 1 from app.user_profile where person_id = ${person.id}`).toHaveLength(
      0,
    );
    expect(
      await admin`select 1 from app.organizer where personal_owner_id = ${person.id}`,
    ).toHaveLength(0);

    await activateSignedInPerson(identity, testAcceptance());
    const [counts] = await admin`
      select (select count(*)::int from app.organizer where personal_owner_id = ${person.id}) as organizers,
             (select count(*)::int from app.category c join app.organizer o on o.id = c.organizer_id
               where o.personal_owner_id = ${person.id}) as categories`;
    expect(counts).toEqual({ organizers: 1, categories: 10 });
  });
});

describe("home and profile loading (F5, T13)", () => {
  it("loads the empty Pessoal with the expense categories in the default order (AC1.5.1)", async () => {
    const ana = await activatedPerson("h");
    const home = await loadHome(ana, new Date("2026-11-28T15:00:00.000Z"));
    expect(home.ok).toBe(true);
    if (!home.ok) return;
    expect(home.value.organizer).toMatchObject({
      name: "Pessoal",
      kind: "personal",
      activeMemberCount: 1,
    });
    expect(home.value.month).toBe("2026-11");
    expect(home.value.categories.map((c) => c.name).slice(0, 5)).toEqual([
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Saúde",
    ]);
    expect(home.value.categories).toHaveLength(10);
    expect(home.value.page).toEqual({ items: [], nextCursor: null });
  });

  it("pages the month by 50 with the category names, and refuses a non-member", async () => {
    const ana = await activatedPerson("l");
    await admin`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id, idempotency_key)
      select o.id, 'expense', 100 + g, ${ana.categoryId}, '2026-11-10', m.id, gen_random_uuid()
      from app.organizer o join app.membership m on m.organizer_id = o.id, generate_series(1, 51) g
      where o.id = ${ana.organizerId}`;
    const home = await loadHome(ana, new Date("2026-11-28T15:00:00.000Z"));
    expect(home.ok && home.value.page.items).toHaveLength(50);
    expect(home.ok && home.value.page.items[0]?.categoryName).toBe("Alimentação");
    const cursor = home.ok ? home.value.page.nextCursor : null;
    expect(cursor).not.toBeNull();

    const more = await handleLoadMore(
      { organizerId: ana.organizerId, month: "2026-11", cursor },
      { meta: meta(), identity: ana },
    );
    expect(more).toMatchObject({ ok: true, value: { nextCursor: null } });
    expect(more.ok && more.value.items).toHaveLength(1);

    const beto = await activatedPerson("k");
    expect(
      await handleLoadMore(
        { organizerId: ana.organizerId, month: "2026-11", cursor },
        { meta: meta(), identity: beto },
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });
    expect(
      await handleLoadMore(
        { organizerId: ana.organizerId, month: "2026-13", cursor: "x" },
        { meta: meta(), identity: ana },
      ),
    ).toMatchObject({ ok: false, kind: "validation" });
  });

  it("answers NOT_FOUND while the space is not ready; the retry activates nothing without an acceptance (F2.5, U7 BR21.3)", async () => {
    const person = await createAuthUser("w");
    const identity = {
      personId: person.id,
      sessionId: person.sessionId,
      verifiedEmail: person.email,
      displayName: "Wal",
    };
    expect(await loadHome(person)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await handleRetryActivation({ meta: meta(), identity })).toEqual({
      ok: true,
      value: { activated: false },
    });
    expect(await loadHome(person)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    // "Antes de começar" gives the acceptance, and the activation prepares the space.
    await activateSignedInPerson(identity, testAcceptance("before-you-start"));
    expect((await loadHome(person)).ok).toBe(true);
  });

  it("loads the profile name and email of the person herself (T13)", async () => {
    const ana = await activatedPerson("p");
    expect(await loadProfile(ana)).toEqual({
      ok: true,
      value: { personId: ana.personId, displayName: "p", verifiedEmail: ana.verifiedEmail },
    });
  });
});

describe("health (NFR9.6)", () => {
  it("answers 200 with the database up", async () => {
    const response = await healthRoute();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("is unavailable when the database cannot be reached", async () => {
    const unreachable = createDatabase("postgresql://app_server:wrong@127.0.0.1:1/postgres");
    try {
      expect(
        await checkHealth(() => withServerCall("private.health", {}, { database: unreachable })),
      ).toBe(false);
    } finally {
      await unreachable.client.end({ timeout: 1 });
    }
  });

  it("answers 503 with no details when the check fails", async () => {
    vi.resetModules();
    vi.doMock("@/app/api/saude/health", () => ({ checkHealth: async () => false }));
    const { GET } = await import("@/app/api/saude/route");
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "indisponível" });
    vi.doUnmock("@/app/api/saude/health");
  });
});
