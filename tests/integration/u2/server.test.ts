import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  handleArchiveCategory,
  handleCreateCategory,
  handleRenameCategory,
  handleRestoreCategory,
} from "@/app/(app)/perfil/categorias/category-handlers";
import { loadCategories } from "@/app/_server/category-use-cases";
import { activateSignedInPerson, loadHome, recordExpense } from "@/app/_server/use-cases";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, createAuthUser, testAcceptance } from "../support/db";

// The category actions and the quick record order against the local Supabase (NFR13.7,
// NFR14.3, BR7.1).
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const NOW = new Date("2026-11-28T15:00:00.000Z");

const meta = (origin = ORIGIN) => ({
  origin,
  address: `test-${randomUUID()}`,
  correlationId: randomUUID(),
});

async function activatedPerson(): Promise<Identity & { organizerId: string }> {
  const person = await createAuthUser("s", "Sara");
  const identity = {
    personId: person.id,
    sessionId: person.sessionId,
    verifiedEmail: person.email,
    displayName: "Sara",
  };
  await activateSignedInPerson(identity, testAcceptance());
  const [row] = await admin`select id from app.organizer where personal_owner_id = ${person.id}`;
  return { ...identity, organizerId: row?.id };
}

async function expenseNames(session: PersonSession): Promise<string[]> {
  const home = await loadHome(session, NOW);
  return home.ok ? home.value.categories.map((c) => c.name) : [];
}

afterAll(async () => {
  await closeDatabase();
});

describe("category actions (F2–F6)", () => {
  it("creates, renames, archives and restores, and records a metric for each action", async () => {
    const sara = await activatedPerson();
    const deps = () => ({ meta: meta(), identity: sara });
    const { organizerId } = sara;

    const created = await handleCreateCategory(
      { organizerId, kind: "expense", name: " Pet " },
      deps(),
    );
    expect(created).toMatchObject({ ok: true, value: { name: "Pet", archived: false } });
    const categoryId = created.ok ? created.value.categoryId : "";
    expect(
      await handleCreateCategory({ organizerId, kind: "expense", name: "pet" }, deps()),
    ).toMatchObject({ ok: false, message: "Essa categoria já existe" });

    expect(
      await handleRenameCategory({ organizerId, categoryId, name: "Bichos" }, deps()),
    ).toMatchObject({ ok: true, value: { name: "Bichos" } });
    expect(await handleArchiveCategory({ organizerId, categoryId }, deps())).toMatchObject({
      ok: true,
    });
    expect(await expenseNames(sara)).not.toContain("Bichos");
    expect(
      await handleCreateCategory({ organizerId, kind: "expense", name: "bichos" }, deps()),
    ).toMatchObject({
      message: "Essa categoria já existe. Ela está arquivada: restaure-a.",
    });
    expect(await handleRestoreCategory({ organizerId, categoryId }, deps())).toMatchObject({
      ok: true,
    });

    const screen = await loadCategories(sara);
    expect(screen.ok && screen.value.organizerId).toBe(organizerId);
    // 10 default expense categories and Pet (now Bichos); no income ones (intent 261206 BR4.1).
    expect(screen.ok && screen.value.categories).toHaveLength(11);
    expect(await expenseNames(sara)).toContain("Bichos");

    await vi.waitFor(async () => {
      const metrics = await admin<{ route: string }[]>`
        select distinct route from private.request_metric where route like 'category.%'`;
      expect(metrics.map((m) => m.route)).toEqual(
        expect.arrayContaining([
          "category.create",
          "category.rename",
          "category.archive",
          "category.restore",
          "category.order",
        ]),
      );
    });
  });

  it("refuses a request of another origin with no effect in the database (NFR14.3)", async () => {
    const sara = await activatedPerson();
    const { organizerId } = sara;
    const before = await admin`select id, name, archived_at from app.category
                               where organizer_id = ${organizerId} order by id`;
    const categoryId = before[0]?.id as string;
    const forged = () => ({ meta: meta("https://evil.example"), identity: sara });
    const results = [
      await handleCreateCategory({ organizerId, kind: "expense", name: "Pet" }, forged()),
      await handleRenameCategory({ organizerId, categoryId, name: "Pet" }, forged()),
      await handleArchiveCategory({ organizerId, categoryId }, forged()),
      await handleRestoreCategory({ organizerId, categoryId }, forged()),
    ];
    for (const result of results) expect(result).toMatchObject({ ok: false, kind: "forbidden" });
    expect(
      await admin`select id, name, archived_at from app.category
                  where organizer_id = ${organizerId} order by id`,
    ).toEqual(before);
  });

  it("answers NOT_FOUND to a non-member and writes nothing (BR8.1)", async () => {
    const sara = await activatedPerson();
    const other = await activatedPerson();
    expect(
      await handleCreateCategory(
        { organizerId: sara.organizerId, kind: "expense", name: "Pet" },
        { meta: meta(), identity: other },
      ),
    ).toMatchObject({ ok: false, kind: "not_found" });
    expect(
      await admin`select 1 from app.category
                  where organizer_id = ${sara.organizerId} and name = 'Pet'`,
    ).toHaveLength(0);
  });

  it("puts the most used categories first in the home (AC2.7.2)", async () => {
    const sara = await activatedPerson();
    expect((await expenseNames(sara)).slice(0, 2)).toEqual(["Alimentação", "Mercado"]);
    const [lazer] = await admin`select id from app.category
                                where organizer_id = ${sara.organizerId} and name = 'Lazer'`;
    await recordExpense(sara, {
      organizerId: sara.organizerId,
      amountCents: 1000,
      categoryId: lazer?.id as string,
      idempotencyKey: randomUUID(),
    });
    expect((await expenseNames(sara)).slice(0, 3)).toEqual(["Lazer", "Alimentação", "Mercado"]);
  });
});
