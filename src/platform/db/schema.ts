// Drizzle schema of the `app` schema. Source of the generated table and index migrations in
// supabase/migrations/ (`npm run db:generate`). Row Level Security, roles, column privileges,
// database functions, the deferrable category foreign key and the `private` schema live in the
// hand-written `*_security.sql` migrations.
//
// Ownership (contract summary, "Fora dos contratos"): each component reads and writes only
// its own tables through its repositories; the RLS policies are the only cross-table reader.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

export const appSchema = pgSchema("app");

export const MAX_AMOUNT_CENTS = 999_999_999;

// --- Account -----------------------------------------------------------------------------

/** UserProfile (entities.md). The credential itself lives in Supabase Auth. */
export const userProfile = appSchema.table(
  "user_profile",
  {
    personId: uuid("person_id")
      .primaryKey()
      .references(() => authUsers.id),
    displayName: text("display_name").notNull(),
    email: text("email").notNull().unique("user_profile_email_key"),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR1.3: 1 to 60 visible characters, trimmed by the application.
    check(
      "user_profile_display_name_length",
      sql`char_length(${t.displayName}) between 1 and 60 and ${t.displayName} = btrim(${t.displayName})`,
    ),
  ],
);

// --- Organizers --------------------------------------------------------------------------

/** Organizer (entities.md). U1 only creates the personal space "Pessoal". */
export const organizer = appSchema.table(
  "organizer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().default("Pessoal"),
    kind: text("kind", { enum: ["personal", "shared"] }).notNull(),
    // Filled only for kind = 'personal'; unique, so one personal organizer per person (NFR3.6).
    personalOwnerId: uuid("personal_owner_id")
      .unique("organizer_personal_owner_id_key")
      .references(() => userProfile.personId),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("organizer_kind_valid", sql`${t.kind} in ('personal', 'shared')`),
    check("organizer_name_length", sql`char_length(${t.name}) between 1 and 60`),
    check(
      "organizer_personal_owner_matches_kind",
      sql`(${t.kind} = 'personal' and ${t.personalOwnerId} is not null) or (${t.kind} = 'shared' and ${t.personalOwnerId} is null)`,
    ),
  ],
);

/** Membership (entities.md): the base of all data isolation and the author of transactions. */
export const membership = appSchema.table(
  "membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    role: text("role", { enum: ["owner", "member"] })
      .notNull()
      .default("owner"),
    status: text("status", { enum: ["active", "ended"] })
      .notNull()
      .default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [
    check("membership_role_valid", sql`${t.role} in ('owner', 'member')`),
    check("membership_status_valid", sql`${t.status} in ('active', 'ended')`),
    // At most one active membership per person in each organizer (BR2.1).
    uniqueIndex("membership_one_active_per_person")
      .on(t.organizerId, t.personId)
      .where(sql`${t.status} = 'active'`),
    // Lookups of is_active_member (NFR10.3).
    index("membership_person_status_idx").on(t.personId, t.status),
    index("membership_organizer_status_idx").on(t.organizerId, t.status),
    // Target of the composite foreign key from transaction (same-organizer author).
    unique("membership_organizer_id_id_key").on(t.organizerId, t.id),
  ],
);

// --- Categories --------------------------------------------------------------------------

/**
 * Case- and accent-insensitive form of a category name. `lower` and `translate` are immutable,
 * so the expression can back a unique index (the `unaccent` function is not immutable).
 */
export const NORMALIZED_NAME_FROM = "áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ";
export const NORMALIZED_NAME_TO = "aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN";

/** Category (entities.md). */
export const category = appSchema.table(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["expense", "income"] }).notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    check("category_kind_valid", sql`${t.kind} in ('expense', 'income')`),
    check("category_name_length", sql`char_length(${t.name}) between 1 and 40`),
    check("category_sort_order_non_negative", sql`${t.sortOrder} >= 0`),
    // Unique name per organizer and kind, ignoring case and accents (BR3.1, entities.md).
    uniqueIndex("category_normalized_name_key").on(
      t.organizerId,
      t.kind,
      sql`lower(translate(${t.name}, ${sql.raw(`'${NORMALIZED_NAME_FROM}'`)}, ${sql.raw(`'${NORMALIZED_NAME_TO}'`)}))`,
    ),
    // Target of the composite foreign key from transaction (same organizer, same kind).
    unique("category_organizer_id_id_kind_key").on(t.organizerId, t.id, t.kind),
    index("category_organizer_kind_sort_idx").on(t.organizerId, t.kind, t.sortOrder),
  ],
);

// --- Ledger ------------------------------------------------------------------------------

/** Transaction (entities.md). Amounts are integer cents, never floating point (NFR5). */
export const transaction = appSchema.table(
  "transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    kind: text("kind", { enum: ["expense", "income"] }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    categoryId: uuid("category_id").notNull(),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    description: text("description"),
    authorMembershipId: uuid("author_membership_id").notNull(),
    idempotencyKey: uuid("idempotency_key").notNull(),
    // Read as text to keep the microseconds: it is part of the list cursor (BR4.8).
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6, mode: "string" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("transaction_kind_valid", sql`${t.kind} in ('expense', 'income')`),
    check(
      "transaction_amount_cents_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    check(
      "transaction_description_length",
      sql`${t.description} is null or char_length(${t.description}) <= 140`,
    ),
    // The category belongs to the same organizer and has the same kind (security-design §3).
    foreignKey({
      name: "transaction_category_same_organizer_fk",
      columns: [t.organizerId, t.categoryId, t.kind],
      foreignColumns: [category.organizerId, category.id, category.kind],
    }),
    // The author membership belongs to the same organizer (security-design §3).
    foreignKey({
      name: "transaction_author_same_organizer_fk",
      columns: [t.organizerId, t.authorMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    // Idempotency key unique per author membership (BR4.6, NFR9.4).
    unique("transaction_author_idempotency_key").on(t.authorMembershipId, t.idempotencyKey),
    // Month list, most recent first, cursor pagination (NFR1.4, NFR10.3).
    index("transaction_organizer_list_idx").on(
      t.organizerId,
      t.occurredOn.desc(),
      t.createdAt.desc(),
      t.id.desc(),
    ),
    // Usage count of the caller per category: only her own rows are read (NFR1.5, NFR10.5).
    index("transaction_category_usage_idx").on(
      t.organizerId,
      t.authorMembershipId,
      t.kind,
      t.categoryId,
    ),
  ],
);
