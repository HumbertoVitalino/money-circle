// Categories infrastructure: Category repository over `app.category`, inside the person's
// transaction (RLS: active members of the organizer only; a member changes only the name and
// the archiving, and never the default "Outras").
import { and, asc, eq, inArray, isNull, ne, type SQL, sql } from "drizzle-orm";
import { sqlStateOf } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import { category, NORMALIZED_NAME_FROM, NORMALIZED_NAME_TO } from "@/platform/db/schema";

/** Intent 261206, U1 (BR4.1): only expense categories. */
export type CategoryKind = "expense";

export interface CategoryRecord {
  categoryId: string;
  organizerId: string;
  name: string;
  kind: CategoryKind;
  isDefault: boolean;
  sortOrder: number;
  archivedAt: Date | null;
}

export interface NewDefaultCategory {
  name: string;
  kind: CategoryKind;
  sortOrder: number;
}

/** "refused": no row changed, because the category is not there or the database bars it. */
export type RenameOutcome = "renamed" | "duplicate" | "refused";

export interface CategoryRepository {
  insertDefaults(organizerId: string, categories: readonly NewDefaultCategory[]): Promise<void>;
  /** The category as the caller can see it, or null (unknown or of an organizer she cannot read). */
  findById(categoryId: string): Promise<CategoryRecord | null>;
  /** Names of the given categories of the organizer, archived ones included. */
  findNames(organizerId: string, categoryIds: readonly string[]): Promise<CategoryRecord[]>;
  /** Active categories of a kind, in the default order. */
  listActive(organizerId: string, kind: CategoryKind): Promise<CategoryRecord[]>;
  /** Every category of the organizer, archived ones included, by kind in the default order. */
  listAll(organizerId: string): Promise<CategoryRecord[]>;
  /** The category of the kind with the same name ignoring case and accents, archived included. */
  findByName(
    organizerId: string,
    kind: CategoryKind,
    name: string,
    exceptCategoryId?: string,
  ): Promise<CategoryRecord | null>;
  /** A new category at the end of the order of its kind; null when the name is already taken. */
  insert(input: {
    organizerId: string;
    kind: CategoryKind;
    name: string;
  }): Promise<CategoryRecord | null>;
  /** Changes only the name. A taken name leaves the transaction usable. */
  rename(organizerId: string, categoryId: string, name: string): Promise<RenameOutcome>;
  /** Fills archivedAt; false when no row changed. */
  archive(organizerId: string, categoryId: string): Promise<boolean>;
  /** Clears archivedAt; false when no row changed. */
  restore(organizerId: string, categoryId: string): Promise<boolean>;
  /** Deletes every category of the organizer; only an active owner may (BR8.3). */
  deleteByOrganizer(organizerId: string): Promise<void>;
}

const columns = {
  categoryId: category.id,
  organizerId: category.organizerId,
  name: category.name,
  kind: category.kind,
  isDefault: category.isDefault,
  sortOrder: category.sortOrder,
  archivedAt: category.archivedAt,
};

/** The default order, with ties broken by name and then by identifier (NFR9.9). */
const defaultOrder = [asc(category.sortOrder), asc(category.name), asc(category.id)] as const;

/**
 * The very expression of the unique index category_normalized_name_key, so the application
 * has no second rule to compare names with.
 */
function normalizedName(value: SQL | typeof category.name): SQL {
  return sql`lower(translate(${value}, ${sql.raw(`'${NORMALIZED_NAME_FROM}'`)}, ${sql.raw(`'${NORMALIZED_NAME_TO}'`)}))`;
}

const UNIQUE_VIOLATION = "23505";

export function createCategoryRepository(tx: PersonTx): CategoryRepository {
  const own = (organizerId: string, categoryId: string) =>
    and(eq(category.organizerId, organizerId), eq(category.id, categoryId));

  async function setArchivedAt(organizerId: string, categoryId: string, value: SQL | null) {
    const rows = await tx
      .update(category)
      .set({ archivedAt: value })
      .where(own(organizerId, categoryId))
      .returning({ id: category.id });
    return rows.length > 0;
  }

  return {
    async insertDefaults(organizerId, categories) {
      if (categories.length === 0) return;
      await tx.insert(category).values(
        categories.map((item) => ({
          organizerId,
          name: item.name,
          kind: item.kind,
          sortOrder: item.sortOrder,
          isDefault: true,
        })),
      );
    },

    async findById(categoryId) {
      const rows = await tx
        .select(columns)
        .from(category)
        .where(eq(category.id, categoryId))
        .limit(1);
      return rows[0] ?? null;
    },

    async findNames(organizerId, categoryIds) {
      if (categoryIds.length === 0) return [];
      return tx
        .select(columns)
        .from(category)
        .where(and(eq(category.organizerId, organizerId), inArray(category.id, [...categoryIds])));
    },

    async listActive(organizerId, kind) {
      return tx
        .select(columns)
        .from(category)
        .where(
          and(
            eq(category.organizerId, organizerId),
            eq(category.kind, kind),
            isNull(category.archivedAt),
          ),
        )
        .orderBy(...defaultOrder);
    },

    async listAll(organizerId) {
      return tx
        .select(columns)
        .from(category)
        .where(eq(category.organizerId, organizerId))
        .orderBy(asc(category.kind), ...defaultOrder);
    },

    async findByName(organizerId, kind, name, exceptCategoryId) {
      const rows = await tx
        .select(columns)
        .from(category)
        .where(
          and(
            eq(category.organizerId, organizerId),
            eq(category.kind, kind),
            sql`${normalizedName(category.name)} = ${normalizedName(sql`${name}::text`)}`,
            exceptCategoryId ? ne(category.id, exceptCategoryId) : undefined,
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async insert({ organizerId, kind, name }) {
      const rows = await tx
        .insert(category)
        .values({
          organizerId,
          kind,
          name,
          isDefault: false,
          // The position is computed by the insert itself: the largest of the kind plus one.
          sortOrder: sql`(select coalesce(max(c.sort_order), -1) + 1 from app.category c where c.organizer_id = ${organizerId} and c.kind = ${kind})`,
        })
        .onConflictDoNothing()
        .returning(columns);
      return rows[0] ?? null;
    },

    async rename(organizerId, categoryId, name) {
      try {
        // A savepoint: a name taken meanwhile does not abort the caller's transaction.
        const rows = await tx.transaction((savepoint) =>
          savepoint
            .update(category)
            .set({ name })
            .where(own(organizerId, categoryId))
            .returning({ id: category.id }),
        );
        return rows.length > 0 ? "renamed" : "refused";
      } catch (error) {
        if (sqlStateOf(error) === UNIQUE_VIOLATION) return "duplicate";
        throw error;
      }
    },

    archive(organizerId, categoryId) {
      return setArchivedAt(organizerId, categoryId, sql`now()`);
    },

    restore(organizerId, categoryId) {
      return setArchivedAt(organizerId, categoryId, null);
    },

    async deleteByOrganizer(organizerId) {
      await tx.execute(sql`select app.delete_organizer_categories(${organizerId}::uuid)`);
    },
  };
}
