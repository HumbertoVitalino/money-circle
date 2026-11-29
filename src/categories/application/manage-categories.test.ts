import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import {
  archiveCategory,
  createCategory,
  listCategories,
  renameCategory,
  restoreCategory,
} from "./manage-categories";

const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";

async function setup() {
  const store = createInMemoryStore();
  for (const [personId, name] of [
    [ANA, "Ana"],
    [BETO, "Beto"],
  ] as const) {
    await activateInMemory(store, {
      personId,
      verifiedEmail: `${name.toLowerCase()}@exemplo.com`,
      displayName: name,
    });
  }
  const depsFor = (personId: string) => {
    const repos = inMemoryRepositories(store, personId);
    const organizers = createOrganizersPort({
      personId,
      organizers: repos.organizers,
      memberships: repos.memberships,
    });
    return { organizers, categories: repos.categories };
  };
  const organizerOf = (personId: string) =>
    store.organizers.find((o) => o.personalOwnerId === personId)!.id;
  const organizerId = organizerOf(ANA);
  const stored = (name: string, kind = "expense") =>
    store.categories.find(
      (c) => c.organizerId === organizerId && c.name === name && c.kind === kind,
    )!;
  return { store, depsFor, organizerOf, organizerId, stored, ana: depsFor(ANA) };
}

const conflict = (reason: string) => ({ ok: false, error: { code: "CONFLICT", reason } });

describe("create (F2)", () => {
  it("adds an active category at the end of its kind, only in that organizer (AC2.8.1)", async () => {
    const { ana, organizerId, organizerOf, stored, store } = await setup();
    const result = await createCategory({ organizerId, kind: "expense", name: "  Pet " }, ana);
    expect(result).toMatchObject({
      ok: true,
      value: { name: "Pet", kind: "expense", archived: false, fixed: false },
    });
    expect(stored("Pet")).toMatchObject({ isDefault: false, sortOrder: 10 });
    expect(
      store.categories.filter((c) => c.organizerId === organizerOf(BETO) && c.name === "Pet"),
    ).toEqual([]);
    const listed = await listCategories(organizerId, ana);
    expect(listed.ok && listed.value.filter((c) => c.kind === "expense").at(-1)?.name).toBe("Pet");
  });

  it("refuses a repeated name ignoring case and accents, and says when it is archived", async () => {
    const { ana, organizerId, store } = await setup();
    const create = (name: string, kind: "expense" | "income" = "expense") =>
      createCategory({ organizerId, kind, name }, ana);
    expect(await create("alimentacao")).toEqual(conflict("category.duplicate"));
    await create("Pet");
    const pet = store.categories.find((c) => c.name === "Pet")!;
    await archiveCategory({ organizerId, categoryId: pet.categoryId }, ana);
    expect(await create("PET")).toEqual(conflict("category.duplicateArchived"));
    expect(pet.archivedAt).not.toBeNull();
    // The same name in the other kind is another category.
    expect(await create("Pet", "income")).toMatchObject({ ok: true });
    expect(await create("   ")).toMatchObject({ error: { reason: "category.nameRequired" } });
    expect(await create("x", "other" as "income")).toMatchObject({
      error: { code: "VALIDATION", reason: "category.kindInvalid" },
    });
  });

  it("answers CONFLICT when another request takes the name meanwhile (NFR9.9)", async () => {
    const { ana, organizerId, stored } = await setup();
    const archived = { ...stored("Lazer"), archivedAt: new Date() };
    const categories = {
      ...ana.categories,
      findByName: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(archived),
      insert: vi.fn().mockResolvedValue(null),
    };
    expect(
      await createCategory({ organizerId, kind: "expense", name: "Pet" }, { ...ana, categories }),
    ).toEqual(conflict("category.duplicateArchived"));
  });
});

describe("rename (F3)", () => {
  it("changes only the name, accepting a change of spelling (BR6.2, BR6.5)", async () => {
    const { ana, organizerId, stored } = await setup();
    const before = { ...stored("Lazer") };
    const categoryId = before.categoryId;
    expect(await renameCategory({ organizerId, categoryId, name: "LAZER" }, ana)).toMatchObject({
      ok: true,
      value: { name: "LAZER" },
    });
    expect(await renameCategory({ organizerId, categoryId, name: "Passeios" }, ana)).toMatchObject({
      ok: true,
    });
    expect(stored("Passeios")).toEqual({ ...before, name: "Passeios" });
    expect(await renameCategory({ organizerId, categoryId, name: "mercado" }, ana)).toEqual(
      conflict("category.duplicate"),
    );
    expect(await renameCategory({ organizerId, categoryId, name: "" }, ana)).toMatchObject({
      error: { reason: "category.nameRequired" },
    });
  });

  it("answers CONFLICT or NOT_FOUND when the write itself is refused", async () => {
    const { ana, organizerId, stored } = await setup();
    const input = { organizerId, categoryId: stored("Lazer").categoryId, name: "Passeios" };
    const withOutcome = (outcome: "duplicate" | "refused") => ({
      ...ana,
      categories: { ...ana.categories, rename: vi.fn().mockResolvedValue(outcome) },
    });
    expect(await renameCategory(input, withOutcome("duplicate"))).toEqual(
      conflict("category.duplicate"),
    );
    expect(await renameCategory(input, withOutcome("refused"))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("archive and restore (F4, F5)", () => {
  it("archives and restores in place, and repeating either one writes nothing", async () => {
    const { ana, organizerId, stored } = await setup();
    const input = { organizerId, categoryId: stored("Lazer").categoryId };
    const archive = vi.spyOn(ana.categories, "archive");
    const restore = vi.spyOn(ana.categories, "restore");

    expect(await restoreCategory(input, ana)).toMatchObject({ value: { archived: false } });
    expect(restore).not.toHaveBeenCalled();
    expect(await archiveCategory(input, ana)).toMatchObject({ value: { archived: true } });
    const archivedAt = stored("Lazer").archivedAt;
    expect(await archiveCategory(input, ana)).toMatchObject({ value: { archived: true } });
    expect(stored("Lazer").archivedAt).toBe(archivedAt);
    expect(archive).toHaveBeenCalledTimes(1);
    expect(await restoreCategory(input, ana)).toMatchObject({ value: { archived: false } });
    expect(stored("Lazer")).toMatchObject({ archivedAt: null, sortOrder: 5 });
  });

  it("refuses any change to the fixed Outras (BR6.8)", async () => {
    const { ana, organizerId, stored } = await setup();
    const fixed = {
      ok: false,
      error: {
        code: "VALIDATION",
        reason: "category.fixed",
        fields: [{ field: "categoryId", reason: "category.fixed" }],
      },
    };
    for (const kind of ["expense", "income"]) {
      const input = { organizerId, categoryId: stored("Outras", kind).categoryId };
      expect(await renameCategory({ ...input, name: "Diversos" }, ana)).toEqual(fixed);
      expect(await archiveCategory(input, ana)).toEqual(fixed);
      expect(await restoreCategory(input, ana)).toEqual(fixed);
      expect(stored("Outras", kind).archivedAt).toBeNull();
    }
    const listed = await listCategories(organizerId, ana);
    expect(listed.ok && listed.value.filter((c) => c.fixed).map((c) => c.name)).toEqual([
      "Outras",
      "Outras",
    ]);
  });
});

describe("authorization (BR8.1, NFR3.8)", () => {
  it("answers NOT_FOUND to a non-member in every use case, with no data and no write", async () => {
    const { depsFor, organizerId, stored, store } = await setup();
    const beto = depsFor(BETO);
    const before = structuredClone(store.categories);
    const categoryId = stored("Lazer").categoryId;
    const results = [
      await listCategories(organizerId, beto),
      await createCategory({ organizerId, kind: "expense", name: "Pet" }, beto),
      await renameCategory({ organizerId, categoryId, name: "Pet" }, beto),
      await archiveCategory({ organizerId, categoryId }, beto),
      await restoreCategory({ organizerId, categoryId }, beto),
    ];
    for (const result of results) {
      expect(result).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", reason: "organizer.not_found" },
      });
    }
    expect(store.categories).toEqual(before);
  });

  it("does not find a category of another organizer, unknown or with an invalid id", async () => {
    const { ana, organizerId, organizerOf, store } = await setup();
    const betos = store.categories.find((c) => c.organizerId === organizerOf(BETO))!;
    for (const categoryId of [betos.categoryId, randomUUID(), "x"]) {
      expect(await archiveCategory({ organizerId, categoryId }, ana)).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", reason: "category.not_found" },
      });
    }
    expect(betos.archivedAt).toBeNull();
  });
});
