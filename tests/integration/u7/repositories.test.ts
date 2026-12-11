import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createAccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import { currentVersions } from "@/account/legal/catalog";
import { createPolicyAcceptanceRepository } from "@/account/infrastructure/policy-acceptance-repository";
import {
  createRecoveryLinkRepository,
  recoveryTokenKey,
} from "@/account/infrastructure/recovery-link-repository";
import {
  acceptPolicyFor,
  giveUpSignupFor,
  latestAcceptanceFor,
  readPrivacyFor,
} from "@/app/_server/account-use-cases";
import { activateSignedInPerson } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, createAuthUser, type TestPerson, testAcceptance } from "../support/db";

// U7 repositories and their compositions against the local Supabase (plan Step 7): the acceptance
// under RLS (only the person herself, no UPDATE or DELETE), the deletion functions on auth.uid(),
// and the recovery-link marker through the closed list of withServerCall.
const admin = adminSql();

afterAll(async () => {
  await closeDatabase();
});

function identityOf(person: TestPerson, displayName = "Pessoa") {
  return {
    personId: person.id,
    sessionId: person.sessionId,
    verifiedEmail: person.email,
    displayName,
  };
}

async function activated(prefix: string): Promise<TestPerson> {
  const person = await createAuthUser(prefix);
  await activateSignedInPerson(identityOf(person), testAcceptance());
  return person;
}

describe("policy acceptance repository (BR21.3, BR21.4)", () => {
  it("writes the acceptance with the activation and reads it back as the latest", async () => {
    const ana = await activated("u7ra");
    const latest = await latestAcceptanceFor(ana);
    // Intent 261206, U7: the versions current today (the policy 2026-12-v2 since 2026-12-10).
    expect(latest).toMatchObject({
      personId: ana.id,
      ...currentVersions(new Date()),
      channel: "signup-form",
    });
  });

  it("appends a new version and the latest is the most recent; the same versions write nothing", async () => {
    const ana = await activated("u7rb");
    const later = new Date(Date.now() + 60_000);
    const wrote = await withPersonTransaction(ana, async (tx) => {
      const repo = createPolicyAcceptanceRepository(tx);
      const first = await repo.insert(ana.id, {
        policyVersion: "2027-03-v2",
        termsVersion: "2026-12-v1",
        acceptedAt: later,
        channel: "before-you-start",
      });
      const again = await repo.insert(ana.id, {
        policyVersion: "2027-03-v2",
        termsVersion: "2026-12-v1",
        acceptedAt: new Date(later.getTime() + 1_000),
        channel: "before-you-start",
      });
      return [first, again];
    });
    expect(wrote).toEqual([true, false]);
    expect(await latestAcceptanceFor(ana)).toMatchObject({
      policyVersion: "2027-03-v2",
      channel: "before-you-start",
    });
    const [count] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.policy_acceptance where person_id = ${ana.id}`;
    expect(count?.n).toBe(2);
  });

  it("never shows or writes another person's acceptance (RLS)", async () => {
    const ana = await activated("u7rc");
    const beto = await activated("u7rd");
    expect(
      await withPersonTransaction(beto, (tx) =>
        createPolicyAcceptanceRepository(tx).findLatest(ana.id),
      ),
    ).toBeNull();
    await expect(
      withPersonTransaction(beto, (tx) =>
        createPolicyAcceptanceRepository(tx).insert(ana.id, testAcceptance("before-you-start")),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("has no UPDATE nor DELETE for the person herself", async () => {
    const ana = await activated("u7re");
    await expect(
      withPersonTransaction(ana, (tx) =>
        tx.execute(sql`update app.policy_acceptance set channel = 'before-you-start'`),
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      withPersonTransaction(ana, (tx) => tx.execute(sql`delete from app.policy_acceptance`)),
    ).rejects.toMatchObject({ code: "42501" });
  });
});

describe("acceptPolicyFor and readPrivacyFor (BR21.5, BR21.14)", () => {
  it("activates on 'Continuar' with before-you-start, creating the personal space", async () => {
    const bia = await createAuthUser("u7rf");
    const result = await acceptPolicyFor(identityOf(bia, "Bia"), {
      ...currentVersions(new Date()),
      accepted: true,
    });
    expect(result).toEqual({ ok: true, value: { activated: true } });
    const [row] = await admin<{ channel: string; organizers: number }[]>`
      select a.channel,
             (select count(*)::int from app.organizer o where o.personal_owner_id = a.person_id) as organizers
      from app.policy_acceptance a where a.person_id = ${bia.id}`;
    expect(row).toEqual({ channel: "before-you-start", organizers: 1 });
  });

  it("refuses versions other than the current ones without writing (NFR9.33)", async () => {
    const caio = await createAuthUser("u7rg");
    const result = await acceptPolicyFor(identityOf(caio), {
      policyVersion: "2026-01-v0",
      termsVersion: "2026-12-v1",
      accepted: true,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(await admin`select 1 from app.user_profile where person_id = ${caio.id}`).toHaveLength(
      0,
    );
  });

  it("reads the latest acceptance and the contact email of the environment", async () => {
    const ana = await activated("u7rh");
    const view = await readPrivacyFor(ana, "privacidade@orcabeto.local");
    expect(view.ok && view.value).toMatchObject({
      latest: currentVersions(new Date()),
      contactEmail: "privacidade@orcabeto.local",
      answerDays: 15,
    });
  });
});

describe("account deletion repository (security-design §6, §7)", () => {
  it("locks the caller's row and answers whether it exists", async () => {
    const ana = await activated("u7ri");
    expect(
      await withPersonTransaction(ana, (tx) => createAccountDeletionRepository(tx).lockMine()),
    ).toBe(true);
  });

  it("refuses delete_my_account when AccountDeleted was not published in the transaction", async () => {
    const ana = await activated("u7rj");
    await expect(
      withPersonTransaction(ana, (tx) => createAccountDeletionRepository(tx).deleteMine()),
    ).rejects.toMatchObject({ code: "42501" });
    expect(await admin`select 1 from auth.users where id = ${ana.id}`).toHaveLength(1);
  });

  it("'Não quero criar a conta' removes a person without profile from the provider (BR21.24)", async () => {
    const dani = await createAuthUser("u7rk");
    expect(await giveUpSignupFor(dani)).toEqual({ ok: true, value: { removed: true } });
    const [left] = await admin<{ users: number; identities: number; sessions: number }[]>`
      select (select count(*)::int from auth.users where id = ${dani.id}) as users,
             (select count(*)::int from auth.identities where user_id = ${dani.id}) as identities,
             (select count(*)::int from auth.sessions where user_id = ${dani.id}) as sessions`;
    expect(left).toEqual({ users: 0, identities: 0, sessions: 0 });
  });

  it("'Não quero criar a conta' is refused for an activated person, with no effect", async () => {
    const ana = await activated("u7rl");
    expect(await giveUpSignupFor(ana)).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(await admin`select 1 from auth.users where id = ${ana.id}`).toHaveLength(1);
  });
});

describe("recovery link marker (BR21.10)", () => {
  it("marks a token hash as used and keeps only its HMAC", async () => {
    const repo = createRecoveryLinkRepository();
    const tokenHash = randomBytes(28).toString("hex");
    expect(await repo.wasUsed(tokenHash)).toBe(false);
    await repo.markUsed(tokenHash);
    await repo.markUsed(tokenHash);
    expect(await repo.wasUsed(tokenHash)).toBe(true);
    const rows = await admin<{ token_hash_hmac: string }[]>`
      select token_hash_hmac from app.recovery_link_use
      where token_hash_hmac = ${recoveryTokenKey(tokenHash)}`;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.token_hash_hmac).not.toContain(tokenHash);
  });
});
