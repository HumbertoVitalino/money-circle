// Drizzle schema of the `app` schema. Source of the generated table and index migrations in
// supabase/migrations/ (`npm run db:generate`). Row Level Security, roles, column privileges,
// database functions, the deferrable category foreign key and the `private` schema live in the
// hand-written `*_security.sql` migrations.
//
// Ownership (contract summary, "Fora dos contratos"): each component reads and writes only
// its own tables through its repositories; the RLS policies are the only cross-table reader.
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
// Relative on purpose: drizzle-kit loads this file without the `@/` alias.
import { CONFIRMATION_STATUSES, OWNERSHIP_KINDS } from "../../ledger/domain/ownership-kinds";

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
    // Intent 261206, U4 (BR2.3; NFR2.22): the moment the person chose "Fazer depois" on the
    // welcome. Written only by app.defer_my_welcome, never cleared (user_profile_welcome_once).
    // Since intent 261220 it marks that she left the guided steps, by "Fazer depois" or at their end.
    welcomeDeferredAt: timestamp("welcome_deferred_at", { withTimezone: true }),
    // Intent 261220 (FR1.2, FR5.6): the answer to "Como você vai usar?"; empty while she has not
    // answered. Written only by app.set_my_usage_mode, which may change it.
    usageMode: text("usage_mode", { enum: ["shared", "solo"] }),
    // Intent 261220 (FR5.4): when she dismissed the card "Primeiros passos". Written only by
    // app.dismiss_my_first_steps, never cleared (user_profile_first_steps_once).
    firstStepsDismissedAt: timestamp("first_steps_dismissed_at", { withTimezone: true }),
  },
  (t) => [
    // BR1.3: 1 to 60 visible characters, trimmed by the application.
    check(
      "user_profile_display_name_length",
      sql`char_length(${t.displayName}) between 1 and 60 and ${t.displayName} = btrim(${t.displayName})`,
    ),
    check("user_profile_usage_mode_valid", sql`${t.usageMode} in ('shared', 'solo')`),
  ],
);

/**
 * PolicyAcceptance (U7, entities.md; FR9.3, AC1.6.3, BR21.3): one acceptance of the privacy policy
 * and the terms of use, with the versions and the moment. Only appended, never changed; the one
 * that counts is the most recent of the person. Accepting the same versions again creates no
 * other row. Only the person herself reads and inserts hers (NFR3.30); only app.delete_my_account
 * deletes them. The Row Level Security is in the hand-written u7_account_security migration.
 */
export const policyAcceptance = appSchema.table(
  "policy_acceptance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    policyVersion: text("policy_version").notNull(),
    termsVersion: text("terms_version").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
    channel: text("channel", { enum: ["signup-form", "before-you-start"] }).notNull(),
  },
  (t) => [
    check(
      "policy_acceptance_channel_valid",
      sql`${t.channel} in ('signup-form', 'before-you-start')`,
    ),
    check(
      "policy_acceptance_versions_format",
      sql`char_length(${t.policyVersion}) between 1 and 40 and char_length(${t.termsVersion}) between 1 and 40`,
    ),
    unique("policy_acceptance_person_versions_key").on(t.personId, t.policyVersion, t.termsVersion),
    // The most recent acceptance of the person (NFR10.16).
    index("policy_acceptance_person_accepted_idx").on(t.personId, t.acceptedAt.desc()),
  ],
);

/**
 * AccountDeletionLog (U7, NFR12.3, security-design §6 and §11): who deleted the account and when,
 * kept 35 days so a restored backup never brings a deleted account back (ops:redelete). Only the
 * identifier and the date; no policy for `authenticated`: only app.delete_my_account writes it and
 * the purge_deletion_log job deletes it.
 */
export const accountDeletionLog = appSchema.table(
  "account_deletion_log",
  {
    personId: uuid("person_id").primaryKey(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // The 35-day purge (NFR12.3).
    index("account_deletion_log_deleted_at_idx").on(t.deletedAt),
  ],
);

/**
 * RecoveryLinkUse (U7, BR21.10, security-design §5): the HMAC of a recovery token hash accepted by
 * the provider, so a reused link shows "Este link já foi usado" instead of "Este link expirou".
 * Only the hash and the date, without person or email, for 2 days. No policy: written and read only
 * by app.mark_recovery_link_used and app.recovery_link_was_used (plan adjustment 3).
 */
export const recoveryLinkUse = appSchema.table(
  "recovery_link_use",
  {
    tokenHashHmac: text("token_hash_hmac").primaryKey(),
    usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("recovery_link_use_hmac_format", sql`${t.tokenHashHmac} ~ '^[0-9a-f]{64}$'`),
    // The 2-day purge (NFR9.33).
    index("recovery_link_use_used_at_idx").on(t.usedAt),
  ],
);

/**
 * Card (U4, entities.md): a credit card of the person, used only to decide the month of the
 * installments (ADR-006). Archived, never deleted by the person (BR16.3); deleted only on account
 * deletion, through app.delete_my_cards_on_account_deletion. Only its owner reads it (NFR3.18).
 */
export const card = appSchema.table(
  "card",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    name: text("name").notNull(),
    closingDay: integer("closing_day").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR16.1: 1 to 40 characters, trimmed by the application.
    check(
      "card_name_length",
      sql`char_length(${t.name}) between 1 and 40 and ${t.name} = btrim(${t.name})`,
    ),
    check("card_closing_day_range", sql`${t.closingDay} between 1 and 31`),
    // The person's own cards (NFR3.18, NFR10.9).
    index("card_person_idx").on(t.personId),
  ],
);

// --- PersonalIncome (intent 261206, U1) --------------------------------------------------
//
// The person's own income (ADR-016): sources with a default amount by month. The Row Level
// Security (only the person herself, NFR2.1), the column privileges and the internal
// app.person_month_incomes, the only cross-person reader used by the Divisão (NFR2.2), are in
// the hand-written part of the u1_income_profile migration. Months are stored as the first day of
// the month (America/Sao_Paulo civil months); amounts are integer cents (NFR3.1).

/**
 * IncomeSource (entities.md, BR1.1, BR1.3, BR1.7): one income source of the person, counted every
 * month from `start_month` to `end_month` (the last month it counts; empty while open). The person
 * reference does not cascade: the AccountDeleted reaction deletes the sources before the profile
 * (BR5.4), and a source left over makes the deletion fail whole (BR5.5).
 */
export const incomeSource = appSchema.table(
  "income_source",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    name: text("name").notNull(),
    startMonth: date("start_month", { mode: "string" }).notNull(),
    endMonth: date("end_month", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR1.1: 1 to 60 characters, trimmed by the application.
    check(
      "income_source_name_length",
      sql`char_length(${t.name}) between 1 and 60 and ${t.name} = btrim(${t.name})`,
    ),
    // BR1.3: the first day of a month, from 2000-01 (the upper bound, the current month, is
    // checked by the insert policy, because it depends on the moment of the write).
    check(
      "income_source_start_month_valid",
      sql`${t.startMonth} >= date '2000-01-01' and extract(day from ${t.startMonth}) = 1`,
    ),
    // BR1.7: the last month it counts, never before the start.
    check(
      "income_source_end_month_valid",
      sql`${t.endMonth} is null or (${t.endMonth} >= ${t.startMonth} and extract(day from ${t.endMonth}) = 1)`,
    ),
    // The sources of a person (NFR1.6).
    index("income_source_person_idx").on(t.personId),
  ],
);

/**
 * IncomeSourceAmount (entities.md, BR1.2, BR1.5, BR1.6): the default amount of a source from a
 * month on. The amount of a month is the row with the largest `from_month` not after it. One row
 * per source and month: changing twice in the same month replaces the row (NFR3.6). The primary
 * key serves the lookup of the amount in force (NFR1.6).
 */
export const incomeSourceAmount = appSchema.table(
  "income_source_amount",
  {
    sourceId: uuid("source_id")
      .notNull()
      .references(() => incomeSource.id, { onDelete: "cascade" }),
    fromMonth: date("from_month", { mode: "string" }).notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ name: "income_source_amount_pkey", columns: [t.sourceId, t.fromMonth] }),
    check(
      "income_source_amount_cents_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    check("income_source_amount_from_month_valid", sql`extract(day from ${t.fromMonth}) = 1`),
  ],
);

// Intent 261206, U2: the month adjustments and the one-off incomes. Their Row Level Security
// (only the person herself, BR4.1, NFR2.8), the column privileges and the new bodies of the
// functions that read them are in the hand-written part of the u2_income_adjustments migration.

/**
 * IncomeSourceAdjustment (U2 entities.md; BR1.1, BR1.3, BR1.5): the amount of a source in one
 * single month, instead of its default; zero is valid. One row per source and month (adjusting
 * again replaces it); the primary key is also the lookup of NFR1.15. Deleting the source deletes
 * its adjustments.
 */
export const incomeSourceAdjustment = appSchema.table(
  "income_source_adjustment",
  {
    sourceId: uuid("source_id")
      .notNull()
      .references(() => incomeSource.id, { onDelete: "cascade" }),
    month: date("month", { mode: "string" }).notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "income_source_adjustment_pkey", columns: [t.sourceId, t.month] }),
    check(
      "income_source_adjustment_cents_range",
      sql`${t.amountCents} between 0 and ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    check("income_source_adjustment_month_valid", sql`extract(day from ${t.month}) = 1`),
  ],
);

/**
 * OneOffIncome (U2 entities.md; BR2.1–BR2.4, BR2.6): money that comes in once, counted only in
 * the entries of the month of its date, never in the Divisão. Never changed (BR2.5). The person
 * reference does not cascade: the AccountDeleted reaction deletes the one-offs before the profile
 * (BR4.3). The same submission repeated writes one row (unique person and key, NFR3.10).
 */
export const incomeOneOff = appSchema.table(
  "income_one_off",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    receivedOn: date("received_on", { mode: "string" }).notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    description: text("description").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR2.1: from 2000-01-01 (the upper bound, today, is checked by the domain).
    check("income_one_off_received_on_valid", sql`${t.receivedOn} >= date '2000-01-01'`),
    // BR2.2: R$ 0,01 to R$ 9.999.999,99.
    check(
      "income_one_off_cents_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    // BR2.3: 1 to 140 characters, trimmed by the application.
    check(
      "income_one_off_description_length",
      sql`char_length(${t.description}) between 1 and 140 and ${t.description} = btrim(${t.description})`,
    ),
    // NFR1.15, NFR1.12: the one-offs of a person in a range of dates.
    index("income_one_off_person_received_idx").on(t.personId, t.receivedOn),
    // BR2.4, NFR3.10.
    unique("income_one_off_person_key").on(t.personId, t.idempotencyKey),
  ],
);

// --- PersonalBalance (intent 261206, U4) -------------------------------------------------

/** BR1.1: the largest starting wealth, R$ 99.999.999,99. */
export const MAX_STARTING_WEALTH_CENTS = 9_999_999_999;

/**
 * StartingWealth (U4 entities.md; BR1.1, BR1.2; NFR2.21): the wealth the person informed and the
 * month her balance starts. One row per person. Written only by app.set_my_starting_wealth; the
 * trigger starting_wealth_immutable refuses any change of `person_id` or `start_month`, for every
 * role. The person reference does not cascade: the AccountDeleted reaction deletes the row before
 * the profile (contract 15, BR8.4). The Row Level Security is in the hand-written part of the
 * u4_personal_balance migration.
 */
export const startingWealth = appSchema.table(
  "starting_wealth",
  {
    personId: uuid("person_id")
      .primaryKey()
      .references(() => userProfile.personId),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    startMonth: date("start_month", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR1.1: zero to R$ 99.999.999,99, never negative.
    check(
      "starting_wealth_amount_range",
      sql`${t.amountCents} between 0 and ${sql.raw(String(MAX_STARTING_WEALTH_CENTS))}`,
    ),
    // BR1.2: the first day of a month.
    check(
      "starting_wealth_start_month_valid",
      sql`${t.startMonth} = date_trunc('month', ${t.startMonth})`,
    ),
  ],
);

// --- Organizers --------------------------------------------------------------------------

/**
 * Organizer (entities.md). U1 creates the personal space "Pessoal"; U3 creates the shared ones
 * through the restricted function app.create_shared_organizer.
 */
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

/**
 * Membership (entities.md): the base of all data isolation and the author of transactions. It
 * stays after it ends, for the transactions that point to it; an ended membership keeps no
 * personal data (U3, NFR7.9). The `active` / `ended` restrictions, the name-copy trigger and the
 * unique active owner are in the hand-written u3_organizers_security migration, after the
 * existing rows are filled (infrastructure-specification.md, four steps).
 */
export const membership = appSchema.table(
  "membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    // Cleared when the membership ends (BR11.2).
    personId: uuid("person_id").references(() => userProfile.personId),
    // Copy of the profile name, for the other members to see the author (R-06); cleared when
    // the membership ends.
    displayName: text("display_name"),
    role: text("role", { enum: ["owner", "member"] })
      .notNull()
      .default("owner"),
    status: text("status", { enum: ["active", "ended"] })
      .notNull()
      .default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [
    check("membership_role_valid", sql`${t.role} in ('owner', 'member')`),
    check("membership_status_valid", sql`${t.status} in ('active', 'ended')`),
    // At most one active membership per person in each organizer (BR2.1).
    uniqueIndex("membership_one_active_per_person")
      .on(t.organizerId, t.personId)
      .where(sql`${t.status} = 'active'`),
    // Lookups of is_active_member (NFR10.3). U3 reuses it for the switcher and the "already a
    // member" check (NFR10.7): no second index on person_id is created.
    index("membership_person_status_idx").on(t.personId, t.status),
    index("membership_organizer_status_idx").on(t.organizerId, t.status),
    // U3 (NFR10.7): the Members tab and the oldest active member, by joining date.
    index("membership_organizer_active_joined_idx")
      .on(t.organizerId, t.joinedAt)
      .where(sql`${t.status} = 'active'`),
    // Target of the composite foreign key from transaction (same-organizer author).
    unique("membership_organizer_id_id_key").on(t.organizerId, t.id),
  ],
);

/**
 * MembershipExit (intent 261206, U4; NFR-design Q1, BR3.3, NFR2.24): whose a membership ended by
 * `left` or `removed` was, written by app.end_membership before it clears `person_id`. Only the
 * person herself reads her rows; no client role writes. Deleting the organizer deletes the rows
 * with its memberships (cascade); the AccountDeleted reaction of Organizers deletes the person's
 * rows (contract 15), and the person reference does not cascade, so a row left over makes the
 * deletion of the profile fail. The Row Level Security is in the u4_personal_balance migration.
 */
export const membershipExit = appSchema.table(
  "membership_exit",
  {
    membershipId: uuid("membership_id")
      .primaryKey()
      .references(() => membership.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    // The first day of the month of ended_at, in America/Sao_Paulo.
    endedMonth: date("ended_month", { mode: "string" }).notNull(),
  },
  (t) => [
    // NFR1.39: the windows of a person (private.my_membership_windows).
    index("membership_exit_person_idx").on(t.personId, t.organizerId),
  ],
);

// --- PersonalBalance: the stored monthly summary (intent 261206, U4; ADR-012) ---------------

/** The split situations a stored organizer month can have (BR3.2, BR3.3), plus `none`. */
export const BALANCE_SPLIT_STATUSES = [
  "frozen",
  "no-split",
  "waiting",
  "complete",
  "left-unsettled",
  "none",
] as const;

/**
 * One past month of the person's balance (ADR-012, "um resumo por mês"): the numbers of
 * MonthBalanceV1 the next month needs. Written only by app.save_my_balance_summary, never for the
 * current month; deleted from the changed month on by private.invalidate_balance (NFR9.1).
 */
export const balanceMonthSummary = appSchema.table(
  "balance_month_summary",
  {
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    // The first day of the month.
    month: date("month", { mode: "string" }).notNull(),
    incomeCents: bigint("income_cents", { mode: "number" }).notNull(),
    myExpensesCents: bigint("my_expenses_cents", { mode: "number" }).notNull(),
    closingCents: bigint("closing_cents", { mode: "number" }).notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "balance_month_summary_pkey", columns: [t.personId, t.month] }),
    check("balance_month_summary_month_valid", sql`${t.month} = date_trunc('month', ${t.month})`),
  ],
);

/**
 * The person's part of each organizer in a stored month: read for the inherited partial of BR4.3,
 * the top of the organizer and the Pendências. Only her own numbers (NFR2.25).
 */
export const balanceMonthOrganizer = appSchema.table(
  "balance_month_organizer",
  {
    personId: uuid("person_id").notNull(),
    month: date("month", { mode: "string" }).notNull(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id, { onDelete: "cascade" }),
    myShareCents: bigint("my_share_cents", { mode: "number" }).notNull(),
    splitStatus: text("split_status", { enum: BALANCE_SPLIT_STATUSES }).notNull(),
    left: boolean("left").notNull(),
  },
  (t) => [
    primaryKey({
      name: "balance_month_organizer_pkey",
      columns: [t.personId, t.month, t.organizerId],
    }),
    foreignKey({
      name: "balance_month_organizer_summary_fk",
      columns: [t.personId, t.month],
      foreignColumns: [balanceMonthSummary.personId, balanceMonthSummary.month],
    }).onDelete("cascade"),
    check(
      "balance_month_organizer_split_status_valid",
      sql`${t.splitStatus} in (${sql.raw(BALANCE_SPLIT_STATUSES.map((s) => `'${s}'`).join(", "))})`,
    ),
  ],
);

/** Postgres `xid8`: a full transaction id, compared with a snapshot (pg_visible_in_snapshot). */
const xid8 = customType<{ data: string; driverData: string }>({
  dataType: () => "xid8",
});

/**
 * The marks of "invalidated from the changed month on" (ADR-012; plan Step 22), in place of the
 * single updated row of `balance_dirty`: each invalidation only appends a row, so two changes at
 * the same time never wait on each other (NFR3.5). The stored months from the smallest mark on are
 * computed again. Only the save of the person's own summary deletes marks, and only the ones its
 * read saw (`xact_id` visible in the read's snapshot), so a change made during the computation is
 * never hidden (NFR9.1).
 */
export const balanceDirtyLog = appSchema.table(
  "balance_dirty_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    // The first month to compute again; null: from the person's start.
    fromMonth: date("from_month", { mode: "string" }),
    // The transaction that made the change.
    xactId: xid8("xact_id")
      .notNull()
      .default(sql`pg_current_xact_id()`),
  },
  (t) => [
    // The person's marks (read, save) and the marks of one transaction (no repeated mark).
    index("balance_dirty_log_person_idx").on(t.personId, t.xactId),
    check(
      "balance_dirty_log_from_month_valid",
      sql`${t.fromMonth} = date_trunc('month', ${t.fromMonth})`,
    ),
  ],
);

/**
 * Invitation (entities.md, U3). Only pending invitations exist: accepting and cancelling delete
 * the row, and an expired one is deleted at the next access (BR10.8). The invited email is
 * personal data kept only while the invitation is pending (NFR7.7); the link code itself is
 * never stored, only its SHA-256 (NFR3.15). The 7-day limit of `expires_at` and the Row Level
 * Security are in the hand-written u3_organizers_security migration.
 */
export const invitation = appSchema.table(
  "invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    invitedEmail: text("invited_email").notNull(),
    invitedByMembershipId: uuid("invited_by_membership_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    // Last sending, shown in T12 ("convite enviado em 20/11").
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "invitation_email_normalized",
      sql`char_length(${t.invitedEmail}) between 3 and 254 and ${t.invitedEmail} = lower(btrim(${t.invitedEmail}))`,
    ),
    check("invitation_token_hash_format", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`),
    // The inviting membership belongs to the same organizer.
    foreignKey({
      name: "invitation_inviter_same_organizer_fk",
      columns: [t.organizerId, t.invitedByMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    // The accept and the preview look the code up by its hash (NFR10.7).
    uniqueIndex("invitation_token_hash_key").on(t.tokenHash),
    // At most one pending invitation per organizer and email (entities.md).
    uniqueIndex("invitation_organizer_email_key").on(t.organizerId, t.invitedEmail),
    // Cleanup of the person's pending invitations on AccountDeleted (BR10.8).
    index("invitation_invited_email_idx").on(t.invitedEmail),
  ],
);

// --- Categories --------------------------------------------------------------------------

/**
 * Case- and accent-insensitive form of a category name. `lower` and `translate` are immutable,
 * so the expression can back a unique index (the `unaccent` function is not immutable).
 */
export const NORMALIZED_NAME_FROM = "áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ";
export const NORMALIZED_NAME_TO = "aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN";

/**
 * Intent 261206, U1 (BR4.1, NFR2.6): organizers hold only expenses. `kind` stays as a column,
 * part of the composite category key of the transactions, and accepts only `expense`.
 */
const KINDS = ["expense"] as const;

/** Category (entities.md). Only expense categories since intent 261206, U1 (BR4.1). */
export const category = appSchema.table(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    name: text("name").notNull(),
    kind: text("kind", { enum: KINDS }).notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    check("category_kind_valid", sql`${t.kind} = 'expense'`),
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

/** "YYYY-MM": the months of U4 are stored as text in the MonthRef format (America/Sao_Paulo). */
const MONTH_FORMAT = sql.raw(`'^[0-9]{4}-(0[1-9]|1[0-2])$'`);

/**
 * U6 (BR20.7, entities.md): "dividida" or "individual", only on an expense of a shared organizer;
 * empty on incomes and in Pessoal. The hand-written u6 security migration fills `split` in the
 * expenses of shared organizers written before U6.
 */
const SPLIT_MODES = ["split", "individual"] as const;

/**
 * U3 (entities.md, Ownership; ADR-014): the five columns of "de quem é" and of the confirmation,
 * the same in transaction, recurring_series and installment_purchase. `split_mode` stays until a
 * later delivery; the u3 migration keeps both in step by a trigger (BR8.4) and the code of U3
 * never reads it. The confirmation columns are written only by the database (BR2.6): the trigger
 * <table>_ownership_guard and the restricted functions of the u3 migration.
 */
function ownershipColumns() {
  return {
    ownership: text("ownership", { enum: OWNERSHIP_KINDS }),
    ownerMembershipId: uuid("owner_membership_id"),
    confirmationStatus: text("confirmation_status", { enum: CONFIRMATION_STATUSES }),
    confirmationAnsweredAt: timestamp("confirmation_answered_at", {
      withTimezone: true,
      mode: "string",
    }),
    // NFR3.16: +1 on every change of ownership, owner or a reopen column (NFR3.23).
    confirmationRevision: integer("confirmation_revision").notNull().default(0),
  };
}

const OWNERSHIP_LIST = sql.raw(OWNERSHIP_KINDS.map((value) => `'${value}'`).join(", "));
const CONFIRMATION_LIST = sql.raw(CONFIRMATION_STATUSES.map((value) => `'${value}'`).join(", "));

interface OwnershipTable {
  organizerId: AnyPgColumn;
  authorMembershipId: AnyPgColumn;
  ownership: AnyPgColumn;
  ownerMembershipId: AnyPgColumn;
  confirmationStatus: AnyPgColumn;
}

/** U3: the checks, the composite foreign key and the two partial indexes of NFR1.31. */
function ownershipConstraints(name: string, t: OwnershipTable) {
  return [
    check(
      `${name}_ownership_valid`,
      sql`${t.ownership} is null or ${t.ownership} in (${OWNERSHIP_LIST})`,
    ),
    check(
      `${name}_confirmation_status_valid`,
      sql`${t.confirmationStatus} is null or ${t.confirmationStatus} in (${CONFIRMATION_LIST})`,
    ),
    // BR1.3: the named membership exists if and only if the expense is "Só de [nome]".
    check(
      `${name}_owner_iff_member`,
      sql`(${t.ownership} is not distinct from 'member') = (${t.ownerMembershipId} is not null)`,
    ),
    // BR2.1: the confirmation exists if and only if the expense is "Só de [nome]".
    check(
      `${name}_confirmation_iff_member`,
      sql`(${t.ownership} is not distinct from 'member') = (${t.confirmationStatus} is not null)`,
    ),
    // The named membership belongs to the same organizer (as the author's).
    foreignKey({
      name: `${name}_owner_same_organizer_fk`,
      columns: [t.organizerId, t.ownerMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    // NFR1.31: "what waits for me" and "what was refused to me".
    index(`${name}_pending_owner_idx`)
      .on(t.ownerMembershipId)
      .where(sql`${t.confirmationStatus} = 'pending'`),
    index(`${name}_refused_author_idx`)
      .on(t.authorMembershipId)
      .where(sql`${t.confirmationStatus} = 'refused'`),
  ];
}

/**
 * RecurringSeries (U4, entities.md, ADR-003): a transaction repeated every month on the same day.
 * Its occurrences are written by app.ensure_series_month, which copies the series' author
 * (BR15.6, BR15.9). The category foreign key is made deferrable in the hand-written
 * u4_ledger_security migration (plan adjustment 2).
 */
export const recurringSeries = appSchema.table(
  "recurring_series",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    kind: text("kind", { enum: KINDS }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    categoryId: uuid("category_id").notNull(),
    description: text("description"),
    dayOfMonth: integer("day_of_month").notNull(),
    startMonth: text("start_month").notNull(),
    // The first month in which the series no longer appears (FR4.4).
    endMonth: text("end_month"),
    // Up to which month the occurrences were already written; never goes back (BR15.6).
    lastMaterializedMonth: text("last_materialized_month").notNull(),
    authorMembershipId: uuid("author_membership_id").notNull(),
    // The key of the form that created the series (BR14.7).
    idempotencyKey: uuid("idempotency_key"),
    // The undo window of BR14.4 is counted from here (plan adjustment 5).
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6, mode: "string" })
      .notNull()
      .defaultNow(),
    // U6 (BR20.7): copied to every occurrence by app.ensure_series_month (AC2.9.3).
    splitMode: text("split_mode", { enum: SPLIT_MODES }),
    // U3: copied, with the confirmation, to every occurrence (BR5.1).
    ...ownershipColumns(),
    // Intent 261206, U7 (BR2.4): copied to every occurrence by app.ensure_series_month; emptied by
    // app.archive_benefit (BR1.6) and by the database when the benefit is deleted (Q7).
    paidWithBenefitId: uuid("paid_with_benefit_id").references(() => benefit.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    ...ownershipConstraints("recurring_series", t),
    // Intent 261206, U7 (NFR1.66): the series of a benefit, for app.archive_benefit.
    index("recurring_series_paid_with_benefit_idx")
      .on(t.paidWithBenefitId)
      .where(sql`${t.paidWithBenefitId} is not null`),
    check("recurring_series_kind_valid", sql`${t.kind} = 'expense'`),
    check(
      "recurring_series_split_mode_valid",
      sql`${t.splitMode} is null or (${t.splitMode} in ('split', 'individual') and ${t.kind} = 'expense')`,
    ),
    check(
      "recurring_series_amount_cents_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    check(
      "recurring_series_description_length",
      sql`${t.description} is null or char_length(${t.description}) <= 140`,
    ),
    check("recurring_series_day_range", sql`${t.dayOfMonth} between 1 and 31`),
    check(
      "recurring_series_month_format",
      sql`${t.startMonth} ~ ${MONTH_FORMAT} and ${t.lastMaterializedMonth} ~ ${MONTH_FORMAT} and (${t.endMonth} is null or ${t.endMonth} ~ ${MONTH_FORMAT})`,
    ),
    check(
      "recurring_series_end_after_start",
      sql`${t.endMonth} is null or ${t.endMonth} > ${t.startMonth}`,
    ),
    // Same organizer, same kind (as transaction).
    foreignKey({
      name: "recurring_series_category_same_organizer_fk",
      columns: [t.organizerId, t.categoryId, t.kind],
      foreignColumns: [category.organizerId, category.id, category.kind],
    }),
    foreignKey({
      name: "recurring_series_author_same_organizer_fk",
      columns: [t.organizerId, t.authorMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    // Target of the composite foreign key from transaction (same-organizer series).
    unique("recurring_series_organizer_id_id_key").on(t.organizerId, t.id),
    // Idempotency key unique per author membership (BR14.7, NFR9.16).
    unique("recurring_series_author_idempotency_key").on(t.authorMembershipId, t.idempotencyKey),
    // "Is any series of the organizer behind the month?" (NFR1.13, NFR10.9).
    index("recurring_series_organizer_last_idx").on(t.organizerId, t.lastMaterializedMonth),
  ],
);

/**
 * InstallmentPurchase (U4, entities.md, ADR-003): a card purchase in 2 to 24 installments, all
 * written by app.write_installments with the purchase's author (BR17.2, BR17.3, BR15.9). The
 * purchase keeps the closing day it used (R-05) and only the opaque card id (NFR3.18). It is
 * always an expense: `kind` is part of the composite category key.
 */
export const installmentPurchase = appSchema.table(
  "installment_purchase",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    kind: text("kind", { enum: ["expense"] })
      .notNull()
      .default("expense"),
    totalAmountCents: integer("total_amount_cents").notNull(),
    installmentCount: integer("installment_count").notNull(),
    // Emptied only when the card's owner deletes her account (BR18.2, NFR3.22).
    cardId: uuid("card_id").references(() => card.id, { onDelete: "set null" }),
    purchasedOn: date("purchased_on", { mode: "string" }).notNull(),
    firstInstallmentMonth: text("first_installment_month").notNull(),
    categoryId: uuid("category_id").notNull(),
    description: text("description"),
    authorMembershipId: uuid("author_membership_id").notNull(),
    closingDayUsed: integer("closing_day_used").notNull(),
    idempotencyKey: uuid("idempotency_key").notNull(),
    // The undo window of BR14.4 is counted from here (plan adjustment 5).
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6, mode: "string" })
      .notNull()
      .defaultNow(),
    // U6 (BR20.7): copied to every installment by app.write_installments.
    splitMode: text("split_mode", { enum: SPLIT_MODES }),
    // U3: copied, with the confirmation, to every installment (BR5.1).
    ...ownershipColumns(),
  },
  (t) => [
    ...ownershipConstraints("installment_purchase", t),
    check("installment_purchase_kind_expense", sql`${t.kind} = 'expense'`),
    check(
      "installment_purchase_split_mode_valid",
      sql`${t.splitMode} is null or ${t.splitMode} in ('split', 'individual')`,
    ),
    check("installment_purchase_count_range", sql`${t.installmentCount} between 2 and 24`),
    // At least 1 cent per installment, at most the largest amount (BR17.1).
    check(
      "installment_purchase_total_range",
      sql`${t.totalAmountCents} >= ${t.installmentCount} and ${t.totalAmountCents} <= ${sql.raw(String(MAX_AMOUNT_CENTS))}`,
    ),
    check("installment_purchase_closing_day_range", sql`${t.closingDayUsed} between 1 and 31`),
    check(
      "installment_purchase_description_length",
      sql`${t.description} is null or char_length(${t.description}) <= 140`,
    ),
    check("installment_purchase_month_format", sql`${t.firstInstallmentMonth} ~ ${MONTH_FORMAT}`),
    foreignKey({
      name: "installment_purchase_category_same_organizer_fk",
      columns: [t.organizerId, t.categoryId, t.kind],
      foreignColumns: [category.organizerId, category.id, category.kind],
    }),
    foreignKey({
      name: "installment_purchase_author_same_organizer_fk",
      columns: [t.organizerId, t.authorMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    unique("installment_purchase_organizer_id_id_key").on(t.organizerId, t.id),
    unique("installment_purchase_author_idempotency_key").on(
      t.authorMembershipId,
      t.idempotencyKey,
    ),
    index("installment_purchase_organizer_idx").on(t.organizerId),
    index("installment_purchase_card_idx").on(t.cardId),
  ],
);

/** Transaction (entities.md). Amounts are integer cents, never floating point (NFR5). */
export const transaction = appSchema.table(
  "transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    kind: text("kind", { enum: KINDS }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    categoryId: uuid("category_id").notNull(),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    description: text("description"),
    authorMembershipId: uuid("author_membership_id").notNull(),
    // Empty only in the occurrences and installments the database writes (BR14.7, NFR9.16).
    idempotencyKey: uuid("idempotency_key"),
    // Read as text to keep the microseconds: it is part of the list cursor (BR4.8).
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6, mode: "string" })
      .notNull()
      .defaultNow(),
    // U4: the series of an occurrence and the month of the series it belongs to (BR15.1, BR15.6).
    recurringSeriesId: uuid("recurring_series_id"),
    occurrenceMonth: text("occurrence_month"),
    // U4: the purchase of an installment and its number (BR17.6).
    installmentPurchaseId: uuid("installment_purchase_id"),
    installmentNumber: integer("installment_number"),
    // U6 (BR20.7): "split" or "individual" on an expense of a shared organizer, else empty.
    splitMode: text("split_mode", { enum: SPLIT_MODES }),
    // U3 (entities.md): "de quem é" and the confirmation; empty in Pessoal.
    ...ownershipColumns(),
    // Intent 261206, U5 (contract 12): the card also on a purchase without installments, the
    // closing day used and the invoice month. Emptied only when the card's owner deletes her
    // account; the closing day and the month stay (BR3.6). All three are written only by the
    // trigger app.transaction_card_guard (NFR2.34).
    cardId: uuid("card_id").references(() => card.id, { onDelete: "set null" }),
    closingDayUsed: integer("closing_day_used"),
    invoiceMonth: text("invoice_month"),
    // U5 (Q1 of the NFR design, NFR1.51): the month the expense counts in, the first day of the
    // invoice month or of the month of occurred_on. Written by the same trigger, step (7).
    // The application never computes it: an insert sends null and the trigger fills it before the
    // NOT NULL check (a runtime default only; the column has no default in the database).
    countingMonth: date("counting_month", { mode: "string" })
      .notNull()
      .$defaultFn(() => sql`null`),
    // Intent 261206, U7 (contract 14; BR2.1, NFR2.46): the author's benefit that paid the
    // expense, checked by the trigger zz_paid_with_benefit_guard; emptied by the database when the
    // benefit is deleted with the account (Q7).
    paidWithBenefitId: uuid("paid_with_benefit_id").references(() => benefit.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    ...ownershipConstraints("transaction", t),
    // Intent 261206, U7 (NFR1.66): the balance and the use of a benefit, by date.
    index("transaction_paid_with_benefit_idx")
      .on(t.paidWithBenefitId, t.occurredOn)
      .where(sql`${t.paidWithBenefitId} is not null`),
    // U5 (entities.md, Expense): the closing day and the month exist together; a card needs both.
    check(
      "transaction_closing_day_range",
      sql`${t.closingDayUsed} is null or ${t.closingDayUsed} between 1 and 31`,
    ),
    check(
      "transaction_invoice_month_format",
      sql`${t.invoiceMonth} is null or ${t.invoiceMonth} ~ ${MONTH_FORMAT}`,
    ),
    check(
      "transaction_closing_day_with_invoice_month",
      sql`(${t.closingDayUsed} is null) = (${t.invoiceMonth} is null)`,
    ),
    check(
      "transaction_card_with_closing_day",
      sql`${t.cardId} is null or ${t.closingDayUsed} is not null`,
    ),
    // U5 (NFR1.51): the month readers by counting month, then by date inside the month.
    index("transaction_counting_month_list_idx").on(
      t.organizerId,
      t.countingMonth,
      t.occurredOn.desc(),
      t.createdAt.desc(),
      t.id.desc(),
    ),
    // U5 (NFR1.47, NFR1.54): the purchases of one card and invoice month.
    index("transaction_card_month_idx")
      .on(t.cardId, t.invoiceMonth)
      .where(sql`${t.cardId} is not null`),
    check(
      "transaction_split_mode_valid",
      sql`${t.splitMode} is null or (${t.splitMode} in ('split', 'individual') and ${t.kind} = 'expense')`,
    ),
    // U4 (entities.md, NFR10.9).
    check(
      "transaction_idempotency_key_required",
      sql`${t.idempotencyKey} is not null or ${t.recurringSeriesId} is not null or ${t.installmentPurchaseId} is not null`,
    ),
    check(
      "transaction_series_with_month",
      sql`(${t.recurringSeriesId} is null) = (${t.occurrenceMonth} is null)`,
    ),
    check(
      "transaction_occurrence_month_format",
      sql`${t.occurrenceMonth} is null or ${t.occurrenceMonth} ~ ${MONTH_FORMAT}`,
    ),
    check(
      "transaction_purchase_with_number",
      sql`(${t.installmentPurchaseId} is null) = (${t.installmentNumber} is null)`,
    ),
    check(
      "transaction_not_occurrence_and_installment",
      sql`${t.recurringSeriesId} is null or ${t.installmentPurchaseId} is null`,
    ),
    check(
      "transaction_installment_number_range",
      sql`${t.installmentNumber} is null or ${t.installmentNumber} between 1 and 24`,
    ),
    foreignKey({
      name: "transaction_series_same_organizer_fk",
      columns: [t.organizerId, t.recurringSeriesId],
      foreignColumns: [recurringSeries.organizerId, recurringSeries.id],
    }),
    foreignKey({
      name: "transaction_purchase_same_organizer_fk",
      columns: [t.organizerId, t.installmentPurchaseId],
      foreignColumns: [installmentPurchase.organizerId, installmentPurchase.id],
    }),
    // At most one occurrence per series and month (BR15.6, NFR9.17).
    unique("transaction_series_month_key").on(t.recurringSeriesId, t.occurrenceMonth),
    // One row per installment number of a purchase (BR17.6).
    unique("transaction_purchase_number_key").on(t.installmentPurchaseId, t.installmentNumber),
    check("transaction_kind_valid", sql`${t.kind} = 'expense'`),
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

// --- Cards (intent 261206, U5; ADR-013) ----------------------------------------------------
//
// The card moves from Account to Cards with the table unchanged (`card` above). The share, the
// payment and the transfer are new. Row Level Security (forced), the SELECT-only privileges, the
// restricted functions that are the only write path and the triggers are in the hand-written part
// of the u5_shared_cards migration (security-design.md, NFR2.29 to NFR2.36). Amounts are integer
// cents (bigint), never floating point.

/** BR3.3: the share's states; refused, cancelled and ended never change again (BR2.3 to BR2.5). */
export const CARD_SHARE_STATUSES = ["invited", "active", "refused", "cancelled", "ended"] as const;
export const CARD_SHARE_END_REASONS = [
  "owner-stopped",
  "guest-left",
  "no-shared-organizer",
  "account-deleted",
] as const;

/** BR5.1, BR6.3: R$ 99.999.999,99, the largest payment or transfer. */
export const MAX_INVOICE_RECORD_CENTS = 9_999_999_999;

const CARD_SHARE_STATUS_LIST = sql.raw(CARD_SHARE_STATUSES.map((v) => `'${v}'`).join(", "));
const CARD_SHARE_END_REASON_LIST = sql.raw(CARD_SHARE_END_REASONS.map((v) => `'${v}'`).join(", "));

/**
 * CardShare (U5 entities.md; BR2.1 to BR2.6; NFR2.29): the invitation and the share of a card.
 * `owner_person_id` lets the policy read only its own columns (NFR2.30). The guest is emptied only
 * by her account deletion, which ends the share (BR8.2). At most one invited or active share per
 * card, even with two invitations at once (card_share_open_uidx; BR2.2, NFR3.38).
 */
export const cardShare = appSchema.table(
  "card_share",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => card.id, { onDelete: "cascade" }),
    ownerPersonId: uuid("owner_person_id")
      .notNull()
      .references(() => userProfile.personId),
    guestPersonId: uuid("guest_person_id").references(() => userProfile.personId),
    status: text("status", { enum: CARD_SHARE_STATUSES }).notNull().default("invited"),
    endReason: text("end_reason", { enum: CARD_SHARE_END_REASONS }),
    invitedAt: timestamp("invited_at", { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [
    check("card_share_status_valid", sql`${t.status} in (${CARD_SHARE_STATUS_LIST})`),
    check(
      "card_share_end_reason_valid",
      sql`${t.endReason} is null or ${t.endReason} in (${CARD_SHARE_END_REASON_LIST})`,
    ),
    check(
      "card_share_ended_iff_reason",
      sql`(${t.status} = 'ended') = (${t.endReason} is not null and ${t.endedAt} is not null)`,
    ),
    check(
      "card_share_guest_not_owner",
      sql`${t.guestPersonId} is distinct from ${t.ownerPersonId}`,
    ),
    check(
      "card_share_guest_required",
      sql`${t.guestPersonId} is not null or ${t.status} = 'ended'`,
    ),
    uniqueIndex("card_share_open_uidx")
      .on(t.cardId)
      .where(sql`${t.status} in ('invited', 'active')`),
    // NFR1.55: the shares of one person, as guest and as owner.
    index("card_share_guest_idx").on(t.guestPersonId, t.status),
    index("card_share_owner_idx").on(t.ownerPersonId, t.status),
  ],
);

/**
 * InvoicePayment (U5 entities.md; BR5.1 to BR5.4; NFR2.32): a payment of the invoice to the bank,
 * recorded by the card's owner. Never changes anyone's balance (BR7.1). No edition: deleting and
 * recording again (Q3). The key repeats the same send without writing twice (NFR3.37).
 */
export const invoicePayment = appSchema.table(
  "invoice_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => card.id, { onDelete: "cascade" }),
    invoiceMonth: text("invoice_month").notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    paidOn: date("paid_on", { mode: "string" }).notNull(),
    recordedByPersonId: uuid("recorded_by_person_id")
      .notNull()
      .references(() => userProfile.personId),
    idempotencyKey: uuid("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("invoice_payment_month_format", sql`${t.invoiceMonth} ~ ${MONTH_FORMAT}`),
    check(
      "invoice_payment_amount_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_INVOICE_RECORD_CENTS))}`,
    ),
    unique("invoice_payment_recorder_idempotency_key").on(t.recordedByPersonId, t.idempotencyKey),
    index("invoice_payment_card_month_idx").on(t.cardId, t.invoiceMonth),
  ],
);

/**
 * InvoiceTransfer (U5 entities.md; BR6.3 to BR6.6; NFR2.33): a transfer from the guest to the
 * owner for her part of the invoice, recorded by either of them, always tied to the guest of the
 * active share. The two person columns are emptied by an account deletion (BR8.2).
 */
export const invoiceTransfer = appSchema.table(
  "invoice_transfer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => card.id, { onDelete: "cascade" }),
    invoiceMonth: text("invoice_month").notNull(),
    guestPersonId: uuid("guest_person_id").references(() => userProfile.personId),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    transferredOn: date("transferred_on", { mode: "string" }).notNull(),
    recordedByPersonId: uuid("recorded_by_person_id").references(() => userProfile.personId),
    idempotencyKey: uuid("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("invoice_transfer_month_format", sql`${t.invoiceMonth} ~ ${MONTH_FORMAT}`),
    check(
      "invoice_transfer_amount_range",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_INVOICE_RECORD_CENTS))}`,
    ),
    unique("invoice_transfer_recorder_idempotency_key").on(t.recordedByPersonId, t.idempotencyKey),
    index("invoice_transfer_card_month_idx").on(t.cardId, t.invoiceMonth),
    index("invoice_transfer_card_month_guest_idx").on(t.cardId, t.invoiceMonth, t.guestPersonId),
  ],
);

// --- Savings (intent 261206, U6) ----------------------------------------------------------
//
// The person's savings boxes and their investments and redemptions (FR14; entities.md of U6).
// The Row Level Security, the column privileges, the 100-box limit trigger and the restricted
// functions app.savings_invest, app.savings_redeem, app.delete_savings_movement and
// app.delete_my_savings_on_account_deletion are in the hand-written part of the u6_savings
// migration (security-design.md, NFR2.39 to NFR2.42). Amounts are integer cents (bigint).

/** BR1.2, BR1.4, BR1.7: R$ 99.999.999,99, the largest box value and movement. */
export const MAX_SAVINGS_CENTS = 9_999_999_999;
export const SAVINGS_MOVEMENT_KINDS = ["invest", "redeem"] as const;

/**
 * SavingsBox (U6 entities.md; BR1.1, BR1.2, BR1.7, BR1.8; NFR2.39): a savings box of the person,
 * with its current value. Archived, never deleted by the person; deleted only by the reaction to
 * AccountDeleted, before the profile (the person reference does not cascade, ADR-018).
 */
export const savingsBox = appSchema.table(
  "savings_box",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .default(sql`auth.uid()`)
      .references(() => userProfile.personId),
    name: text("name").notNull(),
    currentValueCents: bigint("current_value_cents", { mode: "number" }).notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // BR1.1: 1 to 40 characters, trimmed (NFR2.39, finding 1 of the NFR review).
    check(
      "savings_box_name_chk",
      sql`${t.name} = btrim(${t.name}) and char_length(${t.name}) between 1 and 40`,
    ),
    check(
      "savings_box_value_chk",
      sql`${t.currentValueCents} between 0 and ${sql.raw(String(MAX_SAVINGS_CENTS))}`,
    ),
    // BR1.8: only a box with value zero is archived.
    check("savings_box_archive_chk", sql`${t.archivedAt} is null or ${t.currentValueCents} = 0`),
    // BR1.1 (Q6): the name does not repeat among her boxes not archived, ignoring the case.
    uniqueIndex("savings_box_name_uidx")
      .on(t.personId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
    index("savings_box_person_idx").on(t.personId),
  ],
);

/**
 * SavingsMovement (U6 entities.md; BR1.4, BR1.6, BR1.9 to BR1.11; NFR2.40): an investment or a
 * redemption, with the month whose balance it changes. Written and deleted only by the restricted
 * functions, which change the box and invalidate the balance in the same command (BR2.2). The key
 * repeats the first answer (BR1.11); it dies with the movement.
 */
export const savingsMovement = appSchema.table(
  "savings_movement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    boxId: uuid("box_id")
      .notNull()
      .references(() => savingsBox.id),
    personId: uuid("person_id")
      .notNull()
      .references(() => userProfile.personId),
    kind: text("kind", { enum: SAVINGS_MOVEMENT_KINDS }).notNull(),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    month: date("month", { mode: "string" }).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("savings_movement_kind_chk", sql`${t.kind} in ('invest', 'redeem')`),
    check(
      "savings_movement_amount_chk",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_SAVINGS_CENTS))}`,
    ),
    check("savings_movement_key_chk", sql`char_length(${t.idempotencyKey}) between 1 and 100`),
    check(
      "savings_movement_month_chk",
      sql`${t.month} = date_trunc('month', ${t.occurredOn})::date`,
    ),
    uniqueIndex("savings_movement_key_uidx").on(t.personId, t.idempotencyKey),
    // NFR1.58: the sum by month of the person.
    index("savings_movement_month_idx").on(t.personId, t.month),
    // NFR1.64: the history of a box, by (occurred_on, id) descending.
    index("savings_movement_box_idx").on(t.boxId, t.occurredOn.desc(), t.id.desc()),
  ],
);

// --- Benefits (intent 261206, U7) ---------------------------------------------------------
//
// The person's meal and food benefits (VR, VA) and their recharges (FR15; entities.md of U7). The
// Row Level Security, the column privileges, the trigger app.benefit_recharge_guard, the trigger
// zz_paid_with_benefit_guard on the Ledger tables and the restricted functions are in the
// hand-written part of the u7_benefits migration (security-design.md, NFR2.44 to NFR2.49). The
// balance is never stored: app.my_benefit_balances computes it (BR1.2). Amounts are integer cents.

/** BR1.3: R$ 99.999.999,99, the largest recharge. */
export const MAX_BENEFIT_RECHARGE_CENTS = 9_999_999_999;
export const BENEFIT_KINDS = ["vr", "va"] as const;

/**
 * Benefit (U7 entities.md; BR1.1, BR1.6, BR4.1; NFR2.44): a VR or VA of the person. Archived, never
 * deleted by the person (no DELETE privilege, and `archived_at` only through app.archive_benefit
 * and app.restore_benefit); deleted only by the reaction to AccountDeleted, before the profile.
 */
export const benefit = appSchema.table(
  "benefit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .default(sql`auth.uid()`)
      .references(() => userProfile.personId),
    kind: text("kind", { enum: BENEFIT_KINDS }).notNull(),
    name: text("name").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("benefit_kind_chk", sql`${t.kind} in ('vr', 'va')`),
    // BR1.1: 1 to 40 characters, trimmed.
    check(
      "benefit_name_chk",
      sql`${t.name} = btrim(${t.name}) and char_length(${t.name}) between 1 and 40`,
    ),
    // BR1.1: one active benefit of each kind per person.
    uniqueIndex("benefit_active_kind_uidx")
      .on(t.personId, t.kind)
      .where(sql`${t.archivedAt} is null`),
    index("benefit_person_idx").on(t.personId),
  ],
);

/**
 * BenefitRecharge (U7 entities.md; BR1.3, BR1.5; NFR2.45): a recharge typed by hand. Inserted and
 * deleted by the person under RLS (no UPDATE: to correct it, she deletes and types it again, Q4);
 * the key repeats the first answer (F2, NFR3.51).
 */
export const benefitRecharge = appSchema.table(
  "benefit_recharge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    benefitId: uuid("benefit_id")
      .notNull()
      .references(() => benefit.id),
    personId: uuid("person_id")
      .notNull()
      .default(sql`auth.uid()`)
      .references(() => userProfile.personId),
    amountCents: bigint("amount_cents", { mode: "number" }).notNull(),
    rechargedOn: date("recharged_on", { mode: "string" }).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "benefit_recharge_amount_chk",
      sql`${t.amountCents} between 1 and ${sql.raw(String(MAX_BENEFIT_RECHARGE_CENTS))}`,
    ),
    check("benefit_recharge_key_chk", sql`char_length(${t.idempotencyKey}) between 1 and 100`),
    uniqueIndex("benefit_recharge_key_uidx").on(t.personId, t.idempotencyKey),
    // NFR1.72: the history of a benefit, by (recharged_on, id) descending.
    index("benefit_recharge_history_idx").on(t.benefitId, t.rechargedOn.desc(), t.id.desc()),
  ],
);

// --- IncomeSplit (U6) --------------------------------------------------------------------
//
// The Row Level Security, the column privileges and the restricted functions (app.month_split,
// app.freeze_split_on_exit, app.withdraw_income_consent, app.delete_organizer_income_split,
// private.split_expense_total) are in the hand-written migrations (u6_income_split_security,
// changed by u1_income_profile of intent 261206). Since that intent the split reads the profile
// income of PersonalIncome through app.person_month_incomes, only inside those functions: the
// income of another member never leaves the database unless she chose to show its month total
// (ADR-016, BR2.5).

/** The split mark of BR20.7. */
export type SplitModeValue = (typeof SPLIT_MODES)[number];

/**
 * IncomeSharingSettings (entities.md): who sees the value of the member's income and the
 * consent that is the legal basis of its use (BR20.5, BR20.6, Q3). The row exists only with the
 * consent; withdrawing it deletes the row.
 */
export const incomeSharingSettings = appSchema.table(
  "income_sharing_settings",
  {
    membershipId: uuid("membership_id").primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    visibility: text("visibility", { enum: ["proportion", "amount"] })
      .notNull()
      .default("proportion"),
    consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "income_sharing_settings_visibility_valid",
      sql`${t.visibility} in ('proportion', 'amount')`,
    ),
    foreignKey({
      name: "income_sharing_settings_membership_same_organizer_fk",
      columns: [t.organizerId, t.membershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    index("income_sharing_settings_organizer_idx").on(t.organizerId),
  ],
);

/**
 * SplitSnapshot (entities.md, Q1): the split of a closed month, frozen when a member leaves or
 * withdraws the consent (BR20.9). The first freeze of a month stays; no income is kept.
 */
export const splitSnapshot = appSchema.table(
  "split_snapshot",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizer.id),
    month: text("month").notNull(),
    // A month's sum of split expenses can pass the integer range; bigint, read as a safe number.
    splitTotalCents: bigint("split_total_cents", { mode: "number" }).notNull(),
    frozenAt: timestamp("frozen_at", { withTimezone: true }).notNull().defaultNow(),
    reasonMembershipId: uuid("reason_membership_id").notNull(),
    reason: text("reason", {
      enum: ["left", "removed", "account-deleted", "consent-withdrawn"],
    }).notNull(),
  },
  (t) => [
    check("split_snapshot_month_format", sql`${t.month} ~ ${MONTH_FORMAT}`),
    check("split_snapshot_total_non_negative", sql`${t.splitTotalCents} >= 0`),
    check(
      "split_snapshot_reason_valid",
      sql`${t.reason} in ('left', 'removed', 'account-deleted', 'consent-withdrawn')`,
    ),
    foreignKey({
      name: "split_snapshot_reason_same_organizer_fk",
      columns: [t.organizerId, t.reasonMembershipId],
      foreignColumns: [membership.organizerId, membership.id],
    }),
    // One per organizer and month: a month already frozen is never frozen again (BR20.9).
    uniqueIndex("split_snapshot_organizer_month_key").on(t.organizerId, t.month),
  ],
);

/** SplitSnapshotShare (entities.md): the proportion and the share of a member in a frozen month. */
export const splitSnapshotShare = appSchema.table(
  "split_snapshot_share",
  {
    snapshotId: uuid("snapshot_id")
      .notNull()
      .references(() => splitSnapshot.id),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => membership.id),
    // Hundredths of a percentage point: 60,0% is 6000 (NFR5.4).
    proportionBasisPoints: integer("proportion_basis_points").notNull(),
    shareCents: bigint("share_cents", { mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ name: "split_snapshot_share_pkey", columns: [t.snapshotId, t.membershipId] }),
    check(
      "split_snapshot_share_proportion_range",
      sql`${t.proportionBasisPoints} between 0 and 10000`,
    ),
    check("split_snapshot_share_non_negative", sql`${t.shareCents} >= 0`),
  ],
);
