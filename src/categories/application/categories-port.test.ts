import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES, QUICK_RECORD_VISIBLE } from "@/categories/domain/default-categories";
import { validateCategoryForTransaction } from "@/categories/domain/category-rules";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { createCategoriesPort } from "./categories-port";

const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";

async function setup() {
  const store = createInMemoryStore();
  await activateInMemory(store, {
    personId: ANA,
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  });
  await activateInMemory(store, {
    personId: BETO,
    verifiedEmail: "beto@exemplo.com",
    displayName: "Beto",
  });
  const portFor = (personId: string) => {
    const repos = inMemoryRepositories(store, personId);
    const organizers = createOrganizersPort({
      personId,
      organizers: repos.organizers,
      memberships: repos.memberships,
      invitations: repos.invitations,
    });
    return createCategoriesPort({ organizers, categories: repos.categories });
  };
  const organizerOf = (personId: string) =>
    store.organizers.find((o) => o.personalOwnerId === personId)?.id ?? "";
  const categoryOf = (personId: string, name: string, kind = "expense") =>
    store.categories.find(
      (c) => c.organizerId === organizerOf(personId) && c.name === name && c.kind === kind,
    )!;
  return { store, portFor, organizerOf, categoryOf };
}

describe("BR3.1 default list", () => {
  it("has only the 10 expense categories in the order of Q1 (intent 261206 BR4.1)", () => {
    expect(DEFAULT_CATEGORIES.filter((c) => c.kind === "expense").map((c) => c.name)).toEqual([
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Saúde",
      "Lazer",
      "Educação",
      "Contas",
      "Compras",
      "Outras",
    ]);
    expect(DEFAULT_CATEGORIES).toHaveLength(10);
    expect(DEFAULT_CATEGORIES.every((c) => c.kind === "expense")).toBe(true);
    expect(DEFAULT_CATEGORIES.filter((c) => c.kind === "expense").map((c) => c.sortOrder)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(QUICK_RECORD_VISIBLE).toBe(5);
  });

  it("is created for a new organizer and listed in the default order", async () => {
    const { portFor, organizerOf } = await setup();
    const list = await portFor(ANA).orderForQuickRecord(organizerOf(ANA), "expense", []);
    expect(list.ok && list.value.slice(0, 5).map((c) => c.name)).toEqual([
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Saúde",
    ]);
  });

  it("is ordered for the quick record by use, without the archived categories (BR7.1)", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    categoryOf(ANA, "Mercado").archivedAt = new Date();
    const list = await portFor(ANA).orderForQuickRecord(organizerOf(ANA), "expense", [
      { categoryId: categoryOf(ANA, "Mercado").categoryId, uses: 9 },
      { categoryId: categoryOf(ANA, "Compras").categoryId, uses: 2 },
    ]);
    expect(list.ok && list.value.slice(0, 3).map((c) => [c.name, c.kind, c.archived])).toEqual([
      ["Compras", "expense", false],
      ["Alimentação", "expense", false],
      ["Transporte", "expense", false],
    ]);
    expect(list.ok && list.value).toHaveLength(9);
  });
});

describe("BR3.2 validateForTransaction", () => {
  it("accepts an active category of the same organizer and kind", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    const result = await portFor(ANA).validateForTransaction(
      organizerOf(ANA),
      categoryOf(ANA, "Alimentação").categoryId,
      "expense",
    );
    expect(result).toEqual({ ok: true, value: undefined });
  });

  it("refuses an archived category", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    const category = categoryOf(ANA, "Lazer");
    category.archivedAt = new Date();
    expect(
      await portFor(ANA).validateForTransaction(organizerOf(ANA), category.categoryId, "expense"),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "category.invalid", fields: [{ field: "categoryId" }] },
    });
  });

  it("refuses a category of another kind (an income category left by the old data)", async () => {
    const { store, portFor, organizerOf, categoryOf } = await setup();
    const salary = { ...categoryOf(ANA, "Alimentação"), categoryId: crypto.randomUUID() };
    store.categories.push({ ...salary, kind: "income" as unknown as "expense", name: "Salário" });
    expect(
      await portFor(ANA).validateForTransaction(organizerOf(ANA), salary.categoryId, "expense"),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });

  it("refuses a category of another organizer", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    const betos = categoryOf(BETO, "Alimentação");
    expect(
      await portFor(ANA).validateForTransaction(organizerOf(ANA), betos.categoryId, "expense"),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(
      await portFor(ANA).validateForTransaction(organizerOf(ANA), "not-a-uuid", "expense"),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });

  it("answers NOT_FOUND to a non-member", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    const result = await portFor(BETO).validateForTransaction(
      organizerOf(ANA),
      categoryOf(ANA, "Alimentação").categoryId,
      "expense",
    );
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await portFor(BETO).getCategoryNames(organizerOf(ANA), [])).toMatchObject({ ok: false });
    expect(await portFor(BETO).orderForQuickRecord(organizerOf(ANA), "expense", [])).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("gives category names, archived ones included", async () => {
    const { portFor, organizerOf, categoryOf } = await setup();
    const lazer = categoryOf(ANA, "Lazer");
    lazer.archivedAt = new Date();
    const result = await portFor(ANA).getCategoryNames(organizerOf(ANA), [
      lazer.categoryId,
      "invalid",
      randomUUID(),
    ]);
    expect(result).toEqual({
      ok: true,
      value: [{ categoryId: lazer.categoryId, name: "Lazer", kind: "expense", archived: true }],
    });
  });

  it("is a pure rule over the category facts", () => {
    expect(validateCategoryForTransaction(null, "o", "expense").ok).toBe(false);
    expect(
      validateCategoryForTransaction(
        { organizerId: "o", kind: "expense", archivedAt: null },
        "o",
        "expense",
      ).ok,
    ).toBe(true);
  });
});
