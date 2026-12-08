// In-memory repositories for the domain and application unit tests (unit-test-instructions:
// "portas falsas em memória"). They mimic what the person can see under RLS: rows of the
// organizers where she has an active membership. Used only by tests.
import { randomUUID } from "node:crypto";
import type { AccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import type { CardRecord, CardRepository } from "@/account/infrastructure/card-repository";
import type {
  PolicyAcceptanceRecord,
  PolicyAcceptanceRepository,
} from "@/account/infrastructure/policy-acceptance-repository";
import type {
  UserProfileRecord,
  UserProfileRepository,
} from "@/account/infrastructure/user-profile-repository";
import type {
  CategoryRecord,
  CategoryRepository,
} from "@/categories/infrastructure/category-repository";
import { monthReadiness, type FreezeReason } from "@/income-split/domain/month-split";
import type {
  SharingSettingsRecord,
  SharingSettingsRepository,
} from "@/income-split/infrastructure/sharing-settings-repository";
import type {
  MonthSplitAnswer,
  MyLeftMonthSplitRow,
  MyMonthSplitRow,
  SplitRepository,
} from "@/income-split/infrastructure/split-repository";
import type { StoredMonth } from "@/personal-balance/domain/summary";
import type { BalanceSummaryRepository } from "@/personal-balance/infrastructure/balance-summary-repository";
import type { StartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import { LedgerRefusedError } from "@/ledger/application/ledger-refused";
import { installmentSchedule } from "@/ledger/domain/installment-rules";
import {
  type ConfirmationStatus,
  decideConfirmation,
  type Ownership,
  type OwnershipChoice,
  shareRule,
} from "@/ledger/domain/ownership";
import type {
  InstallmentPurchaseRecord,
  InstallmentPurchaseRepository,
} from "@/ledger/infrastructure/installment-purchase-repository";
import type { LedgerCleanup } from "@/ledger/infrastructure/ledger-cleanup";
import { ledgerErrorOf } from "@/ledger/infrastructure/ledger-errors";
import type {
  RecurringSeriesRecord,
  RecurringSeriesRepository,
} from "@/ledger/infrastructure/recurring-series-repository";
import {
  PENDING_LIST_LIMIT,
  type ShareInputRow,
  type TransactionRecord,
  type TransactionRepository,
} from "@/ledger/infrastructure/transaction-repository";
import {
  type IncomeSource,
  type IncomeSourceAdjustment,
  type IncomeSourceAmount,
  isInForce,
  monthIncome,
} from "@/personal-income/domain/income-source";
import type { OneOffIncome } from "@/personal-income/domain/one-off";
import {
  type IncomeSourceRepository,
  MissingProfileError,
} from "@/personal-income/infrastructure/income-source-repository";
import { splitProportionally } from "@/shared-kernel/money";
import {
  addMonths,
  civilDateInSaoPaulo,
  dateInMonth,
  monthBounds,
  monthOf,
  monthRange,
} from "@/shared-kernel/month-ref";
import type {
  AcceptOutcome,
  InvitationRecord,
  InvitationRepository,
} from "@/organizers/infrastructure/invitation-repository";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type {
  OrganizerKind,
  OrganizerRepository,
} from "@/organizers/infrastructure/organizer-repository";

interface StoredOrganizer {
  id: string;
  name: string;
  kind: OrganizerKind;
  personalOwnerId: string | null;
  /**
   * Intent 261206, U4: when given, the creation instant bounds the months of the Divisão reads,
   * as `organizer.created_at` in the database; the doubles leave it out otherwise.
   */
  createdAt?: Date;
}

interface StoredMembership {
  id: string;
  organizerId: string;
  /** Cleared when the membership ends (U3, NFR7.9). */
  personId: string | null;
  displayName?: string | null;
  role: "owner" | "member";
  status: "active" | "ended";
  joinedAt: Date;
  /**
   * Intent 261206, U4: the month of `joined_at` in São Paulo, for the membership windows; the
   * doubles keep `joinedAt` as a logical clock for the order, so the month is kept apart. When
   * absent, the month of `joinedAt`.
   */
  joinedMonth?: string;
  endedAt?: Date | null;
  lastUsedAt: Date | null;
}

interface StoredInvitation extends InvitationRecord {
  invitedByMembershipId: string;
  tokenHash: string;
}

interface StoredCard extends CardRecord {
  personId: string;
}

export interface InMemoryStore {
  profiles: UserProfileRecord[];
  organizers: StoredOrganizer[];
  memberships: StoredMembership[];
  invitations: StoredInvitation[];
  categories: CategoryRecord[];
  transactions: TransactionRecord[];
  /** U4. */
  series: RecurringSeriesRecord[];
  purchases: InstallmentPurchaseRecord[];
  cards: StoredCard[];
  /** Intent 261206, U1: the income sources of each person (app.income_source and amounts). */
  incomeSources: StoredIncomeSource[];
  incomeAmounts: IncomeSourceAmount[];
  /** Intent 261206, U2: app.income_source_adjustment (one per source and month). */
  incomeAdjustments: IncomeSourceAdjustment[];
  /** Intent 261206, U2: app.income_one_off (unique person and key). */
  incomeOneOffs: StoredOneOff[];
  /** Contract 16: the person of each membership ended (app.end_membership's mark). */
  endMarks: Record<string, string>;
  /** U6. */
  incomeSettings: SharingSettingsRecord[];
  snapshots: StoredSnapshot[];
  /** U7: acceptances, people removed from auth.users and app.account_deletion_log. */
  acceptances: PolicyAcceptanceRecord[];
  removedPeople: string[];
  deletionLog: { personId: string; deletedAt: Date }[];
  /** Intent 261206, U4: app.starting_wealth (one per person) and app.membership_exit. */
  startingWealth: StoredStartingWealth[];
  membershipExits: StoredMembershipExit[];
  /**
   * Intent 261206, U4 (ADR-012; plan Step 22): the stored monthly summary and its invalidation
   * marks (app.balance_dirty_log), only appended; `seq` orders them, and the last one given is
   * `balanceDirtySeq`.
   */
  balanceSummary: (StoredMonth & { personId: string })[];
  balanceDirtyLog: StoredDirtyMark[];
  balanceDirtySeq: number;
  /** What the invalidation saw of each watched table at its last run (syncBalanceInvalidation). */
  balanceShadow?: Map<string, { signature: string; row: Record<string, unknown> }>[];
  clock: number;
  /** U4: the instant the stand-ins of the database functions use for "now" (BR15.6). */
  now: () => Date;
}

/** Intent 261206, U1: an income source with the person it belongs to. */
export interface StoredIncomeSource extends IncomeSource {
  personId: string;
  createdAt: number;
}

/** Intent 261206, U2: a one-off income with the person it belongs to and its key. */
export interface StoredOneOff extends OneOffIncome {
  personId: string;
  idempotencyKey: string;
  createdAt: number;
}

/** Intent 261206, U4: the starting wealth of a person (BR1.1, BR1.2). */
export interface StoredStartingWealth {
  personId: string;
  amountCents: number;
  /** "YYYY-MM". */
  startMonth: string;
}

/** Intent 261206, U4 (Q1): who left or was removed from an organizer, and in which month. */
export interface StoredMembershipExit {
  membershipId: string;
  personId: string;
  organizerId: string;
  /** "YYYY-MM", in São Paulo. */
  endedMonth: string;
}

/**
 * Intent 261206, U4 (plan Step 22): one invalidation mark of app.balance_dirty_log. `seq` stands for
 * the transaction of the change: a read sees the marks up to the last `seq` given, and its version
 * is that number.
 */
export interface StoredDirtyMark {
  seq: number;
  personId: string;
  /** "YYYY-MM"; null: from the person's start. */
  fromMonth: string | null;
}

/** U6: a frozen month with its shares (split_snapshot and split_snapshot_share). */
export interface StoredSnapshot {
  organizerId: string;
  month: string;
  splitTotalCents: number;
  frozenAt: string;
  reasonMembershipId: string;
  reason: FreezeReason;
  shares: { membershipId: string; proportionBasisPoints: number; shareCents: number }[];
}

export function createInMemoryStore(): InMemoryStore {
  return {
    profiles: [],
    organizers: [],
    memberships: [],
    invitations: [],
    categories: [],
    transactions: [],
    series: [],
    purchases: [],
    cards: [],
    incomeSources: [],
    incomeAmounts: [],
    incomeAdjustments: [],
    incomeOneOffs: [],
    endMarks: {},
    incomeSettings: [],
    snapshots: [],
    acceptances: [],
    removedPeople: [],
    deletionLog: [],
    startingWealth: [],
    membershipExits: [],
    balanceSummary: [],
    balanceDirtyLog: [],
    balanceDirtySeq: 0,
    clock: 0,
    now: () => new Date(),
  };
}

export interface InMemoryRepositories {
  profiles: UserProfileRepository;
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
  invitations: InvitationRepository;
  categories: CategoryRepository;
  transactions: TransactionRepository;
  /** U4. */
  series: RecurringSeriesRepository;
  purchases: InstallmentPurchaseRepository;
  cleanup: LedgerCleanup;
  cards: CardRepository;
  /** U7. */
  acceptances: PolicyAcceptanceRepository;
  deletion: AccountDeletionRepository;
}

/** The values actually given: an optional field left undefined changes nothing (U6). */
function withoutUndefined<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

/** Stands for the error a restricted function raises when it refuses the caller. */
function refused(): Error {
  return Object.assign(new Error("refused by the database"), { code: "42501" });
}

/** Intent 261206, U3: a refusal of the Ledger as the repositories raise it (NFR7.14). */
function ledgerRefusal(code: string, hint?: string): LedgerRefusedError {
  return new LedgerRefusedError(ledgerErrorOf({ code, hint })!);
}

/** U3: the "de quem é" columns every Ledger row of the store carries (entities.md). */
interface OwnedRow {
  organizerId: string;
  authorMembershipId: string;
  ownership: Ownership | null;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  confirmationAnsweredAt: string | null;
  confirmationRevision: number;
}

/** U3: what a write sends; the confirmation is never sent (BR2.6). */
function ownershipValues(choice: OwnershipChoice | null | undefined) {
  return {
    ownership: choice?.ownership ?? null,
    ownerMembershipId: choice?.ownership === "member" ? choice.ownerMembershipId : null,
  };
}

/** U3 (NFR3.23): the columns whose change asks the named person to confirm again. */
const SERIES_REOPEN: (keyof RecurringSeriesRecord)[] = [
  "amountCents",
  "dayOfMonth",
  "startMonth",
  "endMonth",
];
const PURCHASE_REOPEN: (keyof InstallmentPurchaseRecord)[] = [
  "totalAmountCents",
  "installmentCount",
  "purchasedOn",
  "firstInstallmentMonth",
];

/** U3: the five columns copied by the restricted functions (BR5.1). */
function copiedOwnership(row: OwnedRow) {
  return {
    ownership: row.ownership,
    ownerMembershipId: row.ownerMembershipId,
    confirmationStatus: row.confirmationStatus,
    confirmationAnsweredAt: row.confirmationAnsweredAt,
    confirmationRevision: row.confirmationRevision,
  };
}

export function inMemoryRepositories(store: InMemoryStore, personId: string): InMemoryRepositories {
  const isMember = (organizerId: string) =>
    store.memberships.some(
      (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
    );
  const tick = () => {
    store.clock += 1;
    return store.clock;
  };
  const profileOf = (id: string) => store.profiles.find((p) => p.personId === id);
  const ownerOf = (organizerId: string) =>
    store.memberships.find(
      (m) => m.organizerId === organizerId && m.role === "owner" && m.status === "active",
    );
  /** Stands for the foreign keys: transactions, consents or snapshots left make it fail. */
  const purgeOrganizer = (organizerId: string) => {
    if (
      store.transactions.some((t) => t.organizerId === organizerId) ||
      store.incomeSettings.some((s) => s.organizerId === organizerId) ||
      store.snapshots.some((s) => s.organizerId === organizerId)
    ) {
      throw Object.assign(new Error("rows left"), { code: "23503" });
    }
    store.invitations = store.invitations.filter((i) => i.organizerId !== organizerId);
    store.memberships = store.memberships.filter((m) => m.organizerId !== organizerId);
    // Intent 261206, U4 (Q1): app.membership_exit goes with its membership (on delete cascade).
    store.membershipExits = store.membershipExits.filter((e) => e.organizerId !== organizerId);
    store.organizers = store.organizers.filter((o) => o.id !== organizerId);
  };
  let accountDeleting = false;

  const profiles: UserProfileRepository = {
    async insertActivated(profile) {
      if (store.profiles.some((p) => p.personId === profile.personId)) return false;
      store.profiles.push({ ...profile, createdAt: profile.activatedAt, welcomeDeferredAt: null });
      return true;
    },
    async findByPersonId(id) {
      return id === personId ? (store.profiles.find((p) => p.personId === id) ?? null) : null;
    },
    // Intent 261206, U4: stands for app.defer_my_welcome (BR2.1): the first mark stays.
    async deferMyWelcome() {
      const profile = profileOf(personId);
      if (!profile) throw refused();
      profile.welcomeDeferredAt ??= new Date(store.now().getTime());
      return profile.welcomeDeferredAt;
    },
  };

  const organizers: OrganizerRepository = {
    async createPersonal({ organizerId, ownerPersonId, name }) {
      if (store.organizers.some((o) => o.personalOwnerId === ownerPersonId)) {
        throw Object.assign(new Error("duplicate personal organizer"), { code: "23505" });
      }
      store.organizers.push({
        id: organizerId,
        name,
        kind: "personal",
        personalOwnerId: ownerPersonId,
      });
    },
    async findPersonalOf(id) {
      const found = store.organizers.find((o) => o.kind === "personal" && o.personalOwnerId === id);
      return found ? { organizerId: found.id, name: found.name, kind: found.kind } : null;
    },
    async listForPerson(id) {
      return store.memberships
        .filter((m) => m.personId === id && m.status === "active")
        .map((m) => {
          const o = store.organizers.find((org) => org.id === m.organizerId);
          return {
            organizerId: m.organizerId,
            name: o?.name ?? "",
            kind: o?.kind ?? "personal",
            activeMemberCount: store.memberships.filter(
              (x) => x.organizerId === m.organizerId && x.status === "active",
            ).length,
          };
        });
    },
    async createShared(name) {
      const profile = profileOf(personId);
      if (!profile?.activatedAt) throw refused();
      const trimmed = name.trim();
      if (trimmed.length < 1 || trimmed.length > 60) {
        throw Object.assign(new Error("invalid name"), { code: "22023" });
      }
      const organizerId = randomUUID();
      store.organizers.push({
        id: organizerId,
        name: trimmed,
        kind: "shared",
        personalOwnerId: null,
        // Intent 261206, U4: organizer.created_at bounds the months of the Divisão reads.
        createdAt: new Date(store.now().getTime()),
      });
      store.memberships.push({
        id: randomUUID(),
        organizerId,
        personId,
        displayName: profile.displayName,
        role: "owner",
        status: "active",
        joinedAt: new Date(tick()),
        joinedMonth: monthOf(store.now()),
        lastUsedAt: new Date(tick()),
      });
      return organizerId;
    },
    async deleteShared(organizerId) {
      const o = store.organizers.find((org) => org.id === organizerId);
      if (!o || o.kind !== "shared" || ownerOf(organizerId)?.personId !== personId) throw refused();
      purgeOrganizer(organizerId);
    },
    async markAccountDeletion() {
      accountDeleting = true;
      return personId;
    },
    async deleteSoleOnAccountDeletion(organizerId) {
      const active = store.memberships.filter(
        (m) => m.organizerId === organizerId && m.status === "active",
      );
      if (!accountDeleting || active.length !== 1 || active[0]?.personId !== personId) {
        throw refused();
      }
      purgeOrganizer(organizerId);
    },
    // Intent 261206, U4: stands for app.delete_my_membership_exits_on_account_deletion.
    async deleteMyExitsOnAccountDeletion() {
      if (!accountDeleting) throw refused();
      store.membershipExits = store.membershipExits.filter((e) => e.personId !== personId);
    },
  };

  const activeOf = (organizerId: string) =>
    store.memberships
      .filter((m) => m.organizerId === organizerId && m.status === "active")
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.id.localeCompare(b.id));

  const memberships: MembershipRepository = {
    async createOwner({ membershipId, organizerId, personId: owner }) {
      store.memberships.push({
        id: membershipId,
        organizerId,
        personId: owner,
        displayName: profileOf(owner)?.displayName ?? null,
        role: "owner",
        status: "active",
        joinedAt: new Date(tick()),
        joinedMonth: monthOf(store.now()),
        lastUsedAt: null,
      });
    },
    async listActiveOf(id) {
      return store.memberships
        .filter((m) => m.personId === id && m.status === "active")
        .map((m) => ({
          organizerId: m.organizerId,
          membershipId: m.id,
          role: m.role,
          organizerKind: store.organizers.find((o) => o.id === m.organizerId)?.kind ?? "personal",
        }));
    },
    async listActiveMembers(organizerId) {
      if (!isMember(organizerId)) return [];
      return activeOf(organizerId).map((m) => ({
        membershipId: m.id,
        displayName: m.displayName ?? "",
        role: m.role,
        joinedAt: m.joinedAt,
      }));
    },
    async countActive(organizerId) {
      return isMember(organizerId) ? activeOf(organizerId).length : 0;
    },
    async findLabels(organizerId, ids) {
      if (!isMember(organizerId)) return [];
      return store.memberships
        .filter((m) => m.organizerId === organizerId && ids.includes(m.id))
        .map((m) => ({ membershipId: m.id, status: m.status, displayName: m.displayName ?? null }));
    },
    async isMemberEmail(organizerId, email) {
      if (!isMember(organizerId)) throw refused();
      const normalized = email.trim().toLowerCase();
      return activeOf(organizerId).some(
        (m) => m.personId !== null && profileOf(m.personId)?.email === normalized,
      );
    },
    async end(membershipId, reason) {
      const target = store.memberships.find((m) => m.id === membershipId);
      if (!target) throw refused();
      if (target.status === "ended") return false;
      const kind = store.organizers.find((o) => o.id === target.organizerId)?.kind;
      if (reason === "removed") {
        if (
          kind !== "shared" ||
          target.personId === personId ||
          ownerOf(target.organizerId)?.personId !== personId
        ) {
          throw refused();
        }
      } else if (
        target.personId !== personId ||
        target.role === "owner" ||
        (reason === "left" && kind !== "shared")
      ) {
        throw refused();
      }
      // Contract 16: the person of the ended membership, kept only for the freeze that follows
      // in the same transaction (the in-memory world has no transactions: one mark per id).
      if (target.personId) store.endMarks[target.id] = target.personId;
      // Intent 261206, U4 (Q1): app.end_membership keeps who left or was removed, and the month.
      if (target.personId && (reason === "left" || reason === "removed")) {
        store.membershipExits.push({
          membershipId: target.id,
          personId: target.personId,
          organizerId: target.organizerId,
          endedMonth: monthOf(store.now()),
        });
      }
      Object.assign(target, {
        status: "ended",
        endedAt: new Date(tick()),
        personId: null,
        displayName: null,
        lastUsedAt: null,
      });
      return true;
    },
    async transferOwnership(organizerId) {
      const owner = ownerOf(organizerId);
      if (!owner || owner.personId !== personId) throw refused();
      const next = activeOf(organizerId).find((m) => m.id !== owner.id);
      if (!next) return null;
      owner.role = "member";
      next.role = "owner";
      return next.id;
    },
    async findActive(organizerId, id) {
      const m = store.memberships.find(
        (x) => x.organizerId === organizerId && x.personId === id && x.status === "active",
      );
      const o = store.organizers.find((org) => org.id === organizerId);
      return m && o
        ? { organizerId, membershipId: m.id, role: m.role, organizerKind: o.kind }
        : null;
    },
    async listActiveUsage(id) {
      return store.memberships
        .filter((m) => m.personId === id && m.status === "active")
        .map((m) => ({
          organizerId: m.organizerId,
          organizerKind: store.organizers.find((o) => o.id === m.organizerId)?.kind ?? "personal",
          lastUsedAt: m.lastUsedAt,
        }));
    },
    async touchLastUsed(organizerId, id) {
      const m = store.memberships.find(
        (x) => x.organizerId === organizerId && x.personId === id && x.status === "active",
      );
      if (!m) return false;
      m.lastUsedAt = new Date(tick());
      return true;
    },
  };

  // Stands for the unique index on the name without case and accents.
  const normalized = (name: string) =>
    name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const defaultOrder = (a: CategoryRecord, b: CategoryRecord) =>
    a.sortOrder - b.sortOrder ||
    a.name.localeCompare(b.name, "pt-BR") ||
    a.categoryId.localeCompare(b.categoryId);
  // Stands for the category_update policy: members only, never the default "Outras".
  const updatable = (organizerId: string, categoryId: string) =>
    store.categories.find(
      (c) =>
        c.organizerId === organizerId &&
        c.categoryId === categoryId &&
        isMember(organizerId) &&
        !(c.isDefault && c.name === "Outras"),
    );

  const categories: CategoryRepository = {
    async insertDefaults(organizerId, list) {
      for (const item of list) {
        store.categories.push({
          categoryId: randomUUID(),
          organizerId,
          name: item.name,
          kind: item.kind,
          isDefault: true,
          sortOrder: item.sortOrder,
          archivedAt: null,
        });
      }
    },
    async findById(categoryId) {
      const c = store.categories.find((x) => x.categoryId === categoryId);
      return c && isMember(c.organizerId) ? c : null;
    },
    async findNames(organizerId, ids) {
      return store.categories.filter(
        (c) => c.organizerId === organizerId && ids.includes(c.categoryId),
      );
    },
    async listActive(organizerId, kind) {
      return store.categories
        .filter((c) => c.organizerId === organizerId && c.kind === kind && c.archivedAt === null)
        .sort(defaultOrder);
    },
    async listAll(organizerId) {
      return store.categories
        .filter((c) => c.organizerId === organizerId)
        .sort((a, b) => a.kind.localeCompare(b.kind) || defaultOrder(a, b));
    },
    async findByName(organizerId, kind, name, exceptCategoryId) {
      return (
        store.categories.find(
          (c) =>
            c.organizerId === organizerId &&
            c.kind === kind &&
            c.categoryId !== exceptCategoryId &&
            normalized(c.name) === normalized(name),
        ) ?? null
      );
    },
    async insert({ organizerId, kind, name }) {
      if (await categories.findByName(organizerId, kind, name)) return null;
      const positions = store.categories
        .filter((c) => c.organizerId === organizerId && c.kind === kind)
        .map((c) => c.sortOrder);
      const record: CategoryRecord = {
        categoryId: randomUUID(),
        organizerId,
        name,
        kind,
        isDefault: false,
        sortOrder: Math.max(-1, ...positions) + 1,
        archivedAt: null,
      };
      store.categories.push(record);
      return record;
    },
    async rename(organizerId, categoryId, name) {
      const found = updatable(organizerId, categoryId);
      if (!found) return "refused";
      if (await categories.findByName(organizerId, found.kind, name, categoryId)) {
        return "duplicate";
      }
      found.name = name;
      return "renamed";
    },
    async archive(organizerId, categoryId) {
      const found = updatable(organizerId, categoryId);
      if (found) found.archivedAt = new Date(tick());
      return found !== undefined;
    },
    async restore(organizerId, categoryId) {
      const found = updatable(organizerId, categoryId);
      if (found) found.archivedAt = null;
      return found !== undefined;
    },
    async deleteByOrganizer(organizerId) {
      const isOwner = store.memberships.some(
        (m) =>
          m.organizerId === organizerId &&
          m.personId === personId &&
          m.role === "owner" &&
          m.status === "active",
      );
      if (!isOwner) throw Object.assign(new Error("not an active owner"), { code: "42501" });
      store.categories = store.categories.filter((c) => c.organizerId !== organizerId);
    },
  };

  // --- Ledger (U4 stands for the policies, the foreign keys and the restricted functions) ---
  const createdNow = () => new Date(store.now().getTime() + tick()).toISOString();
  const withCount = (t: TransactionRecord): TransactionRecord => ({
    ...t,
    installmentCount: t.installmentPurchaseId
      ? (store.purchases.find((p) => p.purchaseId === t.installmentPurchaseId)?.installmentCount ??
        null)
      : null,
    // U3 (BR6.3): read with the row, as the repository's lookup of app.membership.
    ownerEnded:
      t.ownerMembershipId !== null &&
      store.memberships.find((m) => m.id === t.ownerMembershipId)?.status === "ended",
  });

  // --- U3 (intent 261206): stands for the ownership trigger of the three tables (BR3.6) ---
  const writerIn = (organizerId: string) =>
    store.memberships.find(
      (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
    )?.id ?? null;
  /**
   * The trigger of a common write: the revision grows when a reopen column, the choice or the
   * named membership changes; a new or changed named membership must be active in the organizer
   * and not the author (22023); then decideConfirmation, the same table as the SQL function.
   */
  function guarded<T extends OwnedRow>(old: OwnedRow | null, next: T, reopened: boolean): T {
    const ownership = next.ownership;
    const owner = ownership === "member" ? next.ownerMembershipId : null;
    const ownerChanged =
      old === null || old.ownership !== ownership || old.ownerMembershipId !== owner;
    const revision =
      old === null ? 0 : old.confirmationRevision + (reopened || ownerChanged ? 1 : 0);
    if (ownership !== "member") {
      return {
        ...next,
        ownerMembershipId: null,
        confirmationStatus: null,
        confirmationAnsweredAt: null,
        confirmationRevision: revision,
      };
    }
    const named = store.memberships.find((m) => m.id === owner);
    const namedActive = named?.status === "active" && named.organizerId === next.organizerId;
    if ((ownerChanged && !namedActive) || owner === next.authorMembershipId) {
      throw ledgerRefusal("22023");
    }
    const decided = decideConfirmation({
      oldOwnership: old?.ownership ?? null,
      oldOwner: old?.ownerMembershipId ?? null,
      oldStatus: old?.confirmationStatus ?? null,
      oldAnsweredAt: old?.confirmationAnsweredAt ?? null,
      newOwnership: ownership,
      newOwner: owner,
      reopened,
      writer: writerIn(next.organizerId),
      namedActive,
      now: store.now().toISOString(),
    });
    return {
      ...next,
      ownerMembershipId: owner,
      confirmationStatus: decided.status,
      confirmationAnsweredAt: decided.answeredAt,
      confirmationRevision: revision,
    };
  }
  /** Applies `changes` to the stored row through the trigger, in place. */
  function writeGuarded<T extends OwnedRow>(row: T, changes: Partial<T>, reopenKeys: (keyof T)[]) {
    const old = { ...row };
    const next = { ...row, ...changes };
    const reopened = reopenKeys.some((key) => next[key] !== old[key]);
    Object.assign(row, guarded(old, next, reopened));
  }
  /** BR7.2: what the totals count. */
  const counted = (t: TransactionRecord) =>
    t.confirmationStatus === null || t.confirmationStatus === "confirmed";
  const myActiveMemberships = () =>
    store.memberships.filter((m) => m.personId === personId && m.status === "active");
  /** NFR1.22: one row per series or purchase, its oldest, most recent first, at most 100. */
  const myList = (keep: (t: TransactionRecord, mine: Set<string>) => boolean) => {
    const mine = new Set(myActiveMemberships().map((m) => m.id));
    const groups = new Map<string, TransactionRecord>();
    const byDate = (a: TransactionRecord, b: TransactionRecord) =>
      a.occurredOn.localeCompare(b.occurredOn) || a.transactionId.localeCompare(b.transactionId);
    for (const t of [...store.transactions].sort(byDate)) {
      if (t.ownership !== "member" || !keep(t, mine)) continue;
      const group = t.installmentPurchaseId ?? t.recurringSeriesId ?? t.transactionId;
      if (!groups.has(group)) groups.set(group, t);
    }
    return [...groups.values()]
      .sort((a, b) => byDate(b, a))
      .slice(0, PENDING_LIST_LIMIT)
      .map(withCount);
  };
  const visibleTransaction = (id: string) =>
    store.transactions.find((t) => t.transactionId === id && isMember(t.organizerId));
  const isOwnActiveMembership = (organizerId: string, membershipId: string) =>
    store.memberships.some(
      (m) =>
        m.id === membershipId &&
        m.organizerId === organizerId &&
        m.personId === personId &&
        m.status === "active",
    );
  const inPeriod = (
    t: TransactionRecord,
    input: { organizerId: string; fromDate: string; toDate: string },
  ) =>
    t.organizerId === input.organizerId &&
    t.occurredOn >= input.fromDate &&
    t.occurredOn < input.toDate;

  const transactions: TransactionRepository = {
    async insertIdempotent(input) {
      if (
        !isMember(input.organizerId) ||
        !isOwnActiveMembership(input.organizerId, input.authorMembershipId)
      ) {
        throw refused();
      }
      const clash = store.transactions.some(
        (t) =>
          t.authorMembershipId === input.authorMembershipId &&
          t.idempotencyKey === input.idempotencyKey,
      );
      if (clash) return null;
      const { ownership, ...rest } = input;
      const record: TransactionRecord = guarded(
        null,
        {
          ...rest,
          description: input.description ?? null,
          createdAt: createdNow(),
          recurringSeriesId: input.recurringSeriesId ?? null,
          occurrenceMonth: input.occurrenceMonth ?? null,
          installmentPurchaseId: null,
          installmentNumber: null,
          installmentCount: null,
          ...ownershipValues(ownership),
          confirmationStatus: null,
          confirmationAnsweredAt: null,
          confirmationRevision: 0,
          ownerEnded: false,
        },
        false,
      );
      store.transactions.push(record);
      return { ...record };
    },
    // U3: stands for the column privilege on ownership and the named membership.
    async setOwnership(transactionId, choice) {
      const found = visibleTransaction(transactionId);
      if (!found) return null;
      writeGuarded(found, ownershipValues(choice), []);
      return withCount(found);
    },
    // Stands for app.answer_expense_confirmation (contract 12): the named person, active, answers
    // a pending row at its revision, with its series or purchase and their group (BR5.2).
    async answer(kind, id, answer, revision) {
      if (!["transaction", "series", "purchase"].includes(kind)) throw ledgerRefusal("22023");
      if (answer !== "confirmed" && answer !== "refused") throw ledgerRefusal("22023");
      const row: OwnedRow | undefined =
        kind === "transaction"
          ? store.transactions.find((t) => t.transactionId === id)
          : kind === "series"
            ? store.series.find((s) => s.seriesId === id)
            : store.purchases.find((p) => p.purchaseId === id);
      const owner = row?.ownerMembershipId ?? null;
      const named = store.memberships.find((m) => m.id === owner);
      if (!row || !named || named.status !== "active" || named.personId !== personId) {
        throw ledgerRefusal("42501");
      }
      if (row.confirmationStatus !== "pending") throw ledgerRefusal("40001", "answered");
      if (row.confirmationRevision !== revision) throw ledgerRefusal("40001", "stale");
      const seriesId =
        kind === "series"
          ? id
          : kind === "transaction"
            ? (row as TransactionRecord).recurringSeriesId
            : null;
      const purchaseId =
        kind === "purchase"
          ? id
          : kind === "transaction"
            ? (row as TransactionRecord).installmentPurchaseId
            : null;
      const waits = (r: OwnedRow) =>
        r.ownership === "member" &&
        r.ownerMembershipId === owner &&
        r.confirmationStatus === "pending";
      const at = store.now().toISOString();
      const group: OwnedRow[] = [
        ...store.series.filter((s) => s.seriesId === seriesId),
        ...store.purchases.filter((p) => p.purchaseId === purchaseId),
        ...store.transactions.filter(
          (t) =>
            (kind === "transaction" && t.transactionId === id) ||
            (seriesId !== null && t.recurringSeriesId === seriesId) ||
            (purchaseId !== null && t.installmentPurchaseId === purchaseId),
        ),
      ].filter(waits);
      for (const r of group)
        Object.assign(r, { confirmationStatus: answer, confirmationAnsweredAt: at });
      return group.length;
    },
    async listMyPending() {
      return myList(
        (t, mine) => t.confirmationStatus === "pending" && mine.has(t.ownerMembershipId ?? ""),
      );
    },
    async listMyRefused() {
      return myList(
        (t, mine) => t.confirmationStatus === "refused" && mine.has(t.authorMembershipId),
      );
    },
    // Summed by organizer, month, category and rule, as the query (NFR1.23).
    // Stands for app.my_share_inputs (intent 261206, U4): summed by organizer, month, category
    // and rule over the caller's membership windows (NFR1.23, NFR2.24).
    async shareInputs(fromMonth, toMonth) {
      return myShareInputs(store, personId, fromMonth, toMonth);
    },
    // U4 (BR5.4): the expenses of the caller's active organizers in [fromDate, toDate).
    async listMyMonthExpenses(fromDate, toDate) {
      const mine = new Set(myActiveMemberships().map((m) => m.organizerId));
      return store.transactions
        .filter(
          (t) =>
            mine.has(t.organizerId) &&
            t.kind === "expense" &&
            t.occurredOn >= fromDate &&
            t.occurredOn < toDate,
        )
        .sort(
          (a, b) =>
            b.occurredOn.localeCompare(a.occurredOn) ||
            b.createdAt.localeCompare(a.createdAt) ||
            b.transactionId.localeCompare(a.transactionId),
        )
        .map(withCount);
    },
    // Stands for app.refuse_pending_on_exit (BR6.1): only an ended membership; its pending rows
    // and its "member confirmed" series become refused. (Only the database can tell the
    // transaction the end happened in, and the mark is cleared by the IncomeSplit stand-in that
    // runs first: the integration tests cover both.)
    async refusePendingOnExit(membershipId) {
      const target = store.memberships.find((m) => m.id === membershipId);
      if (!target || target.status !== "ended") throw refused();
      const at = store.now().toISOString();
      const rows: OwnedRow[] = [
        ...store.series.filter(
          (s) =>
            s.ownerMembershipId === membershipId &&
            (s.confirmationStatus === "pending" || s.confirmationStatus === "confirmed"),
        ),
        ...store.purchases.filter(
          (p) => p.ownerMembershipId === membershipId && p.confirmationStatus === "pending",
        ),
        ...store.transactions.filter(
          (t) => t.ownerMembershipId === membershipId && t.confirmationStatus === "pending",
        ),
      ];
      for (const r of rows)
        Object.assign(r, { confirmationStatus: "refused", confirmationAnsweredAt: at });
      return rows.length;
    },
    async sumSplitExpenses(input) {
      if (!isMember(input.organizerId)) return 0;
      return store.transactions
        .filter((t) => inPeriod(t, input) && t.kind === "expense" && t.ownership === "split")
        .reduce((total, t) => total + t.amountCents, 0);
    },
    async findByIdempotencyKey(authorMembershipId, key) {
      const found = store.transactions.find(
        (t) =>
          t.authorMembershipId === authorMembershipId &&
          t.idempotencyKey === key &&
          isMember(t.organizerId),
      );
      return found ? withCount(found) : null;
    },
    async findById(transactionId) {
      const found = visibleTransaction(transactionId);
      return found ? withCount(found) : null;
    },
    async update(transactionId, changes) {
      const found = visibleTransaction(transactionId);
      if (!found) return null;
      const { ownership, ...rest } = changes;
      writeGuarded(
        found,
        {
          ...withoutUndefined(rest),
          ...(ownership !== undefined ? ownershipValues(ownership) : {}),
        },
        ["amountCents", "occurredOn"],
      );
      return withCount(found);
    },
    async delete(transactionId) {
      const found = visibleTransaction(transactionId);
      if (!found) return false;
      store.transactions = store.transactions.filter((t) => t !== found);
      return true;
    },
    async sumByKind(input) {
      const rows = isMember(input.organizerId)
        ? store.transactions.filter((t) => inPeriod(t, input) && counted(t))
        : [];
      return { expenseCents: rows.reduce((total, t) => total + t.amountCents, 0) };
    },
    async sumExpensesByCategory(input) {
      const totals = new Map<string, number>();
      if (isMember(input.organizerId)) {
        for (const t of store.transactions) {
          if (inPeriod(t, input) && t.kind === "expense" && counted(t)) {
            totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amountCents);
          }
        }
      }
      return [...totals]
        .map(([categoryId, totalCents]) => ({ categoryId, totalCents }))
        .sort((a, b) => b.totalCents - a.totalCents || a.categoryId.localeCompare(b.categoryId));
    },
    async sumByMonth(input) {
      const byMonth = new Map<string, { expenseCents: number }>();
      if (isMember(input.organizerId)) {
        for (const t of store.transactions) {
          if (!inPeriod(t, input) || !counted(t)) continue;
          const month = t.occurredOn.slice(0, 7);
          const entry = byMonth.get(month) ?? { expenseCents: 0 };
          entry.expenseCents += t.amountCents;
          byMonth.set(month, entry);
        }
      }
      return [...byMonth]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, totals]) => ({ month, ...totals }));
    },
    async listForExport({ organizerIds, fromDate, toDate }) {
      return store.transactions
        .filter(
          (t) =>
            organizerIds.includes(t.organizerId) &&
            isMember(t.organizerId) &&
            t.occurredOn >= fromDate &&
            t.occurredOn < toDate,
        )
        .sort(
          (a, b) =>
            a.organizerId.localeCompare(b.organizerId) ||
            a.occurredOn.localeCompare(b.occurredOn) ||
            a.createdAt.localeCompare(b.createdAt),
        )
        .map(withCount);
    },
    async findMonthRange(organizerIds) {
      const dates = store.transactions
        .filter((t) => organizerIds.includes(t.organizerId) && isMember(t.organizerId))
        .map((t) => t.occurredOn)
        .sort();
      const firstDate = dates[0];
      const lastDate = dates.at(-1);
      return firstDate && lastDate ? { firstDate, lastDate } : null;
    },
    async sumByOrganizer(organizerIds, fromDate, toDate) {
      const totals = new Map<string, { expenseCents: number; outsideTotalCents: number }>();
      for (const t of store.transactions) {
        if (!organizerIds.includes(t.organizerId) || !isMember(t.organizerId)) continue;
        if (t.occurredOn < fromDate || t.occurredOn >= toDate || t.kind !== "expense") continue;
        const entry = totals.get(t.organizerId) ?? { expenseCents: 0, outsideTotalCents: 0 };
        // Intent 261206, U4 (BR7.4): pending and refused stay out of the total, apart.
        if (counted(t)) entry.expenseCents += t.amountCents;
        else entry.outsideTotalCents += t.amountCents;
        totals.set(t.organizerId, entry);
      }
      return [...totals].map(([organizerId, sums]) => ({ organizerId, ...sums }));
    },
    async countByCategory({ organizerId, authorMembershipId }) {
      const uses = new Map<string, number>();
      for (const t of store.transactions) {
        if (t.organizerId === organizerId && t.authorMembershipId === authorMembershipId) {
          uses.set(t.categoryId, (uses.get(t.categoryId) ?? 0) + 1);
        }
      }
      return [...uses].map(([categoryId, total]) => ({ categoryId, uses: total }));
    },
    async listBetween({ organizerId, fromDate, toDate, position, limit }) {
      const key = (t: { occurredOn: string; createdAt: string; transactionId: string }) =>
        `${t.occurredOn}|${t.createdAt}|${t.transactionId}`;
      return store.transactions
        .filter(
          (t) => t.organizerId === organizerId && t.occurredOn >= fromDate && t.occurredOn < toDate,
        )
        .filter((t) => !position || key(t) < key(position))
        .sort((a, b) => (key(a) < key(b) ? 1 : -1))
        .slice(0, limit)
        .map(withCount);
    },
    async countOrganizerTransactions(organizerId) {
      return isMember(organizerId)
        ? store.transactions.filter((t) => t.organizerId === organizerId).length
        : 0;
    },
  };

  const visibleSeries = (id: string) =>
    store.series.find((s) => s.seriesId === id && isMember(s.organizerId));
  const occurrenceDate = (month: string, day: number) => dateInMonth(month, day);

  const series: RecurringSeriesRepository = {
    async insertIdempotent(input) {
      if (
        !isMember(input.organizerId) ||
        !isOwnActiveMembership(input.organizerId, input.authorMembershipId)
      ) {
        throw refused();
      }
      const clash = store.series.some(
        (s) =>
          s.authorMembershipId === input.authorMembershipId &&
          s.idempotencyKey === input.idempotencyKey,
      );
      if (clash) return null;
      const { ownership, ...rest } = input;
      const record: RecurringSeriesRecord = guarded(
        null,
        {
          ...rest,
          endMonth: null,
          lastMaterializedMonth: input.startMonth,
          createdAt: createdNow(),
          ...ownershipValues(ownership),
          confirmationStatus: null,
          confirmationAnsweredAt: null,
          confirmationRevision: 0,
        },
        false,
      );
      store.series.push(record);
      return { ...record };
    },
    async findByIdempotencyKey(authorMembershipId, key) {
      return (
        store.series.find(
          (s) =>
            s.authorMembershipId === authorMembershipId &&
            s.idempotencyKey === key &&
            isMember(s.organizerId),
        ) ?? null
      );
    },
    async findById(seriesId) {
      return visibleSeries(seriesId) ?? null;
    },
    async listActive(organizerId, currentMonth) {
      return store.series.filter(
        (s) =>
          s.organizerId === organizerId &&
          isMember(organizerId) &&
          (s.endMonth === null || s.endMonth > currentMonth),
      );
    },
    async update(seriesId, values) {
      const found = visibleSeries(seriesId);
      if (!found) return false;
      const { ownership, ...rest } = values;
      writeGuarded(
        found,
        {
          ...withoutUndefined(rest),
          ...(ownership !== undefined ? ownershipValues(ownership) : {}),
        },
        SERIES_REOPEN,
      );
      return true;
    },
    async setOwnership(seriesId, choice) {
      const found = visibleSeries(seriesId);
      if (!found) return false;
      writeGuarded(found, ownershipValues(choice), []);
      return true;
    },
    async setOccurrencesOwnershipFrom(seriesId, month, choice) {
      const changed = store.transactions.filter(
        (t) =>
          t.recurringSeriesId === seriesId &&
          (t.occurrenceMonth ?? "") >= month &&
          isMember(t.organizerId),
      );
      for (const t of changed) writeGuarded(t, ownershipValues(choice), []);
      return changed.length;
    },
    async end(seriesId, month) {
      const found = visibleSeries(seriesId);
      if (found) writeGuarded(found, { endMonth: month }, SERIES_REOPEN);
      return found !== undefined;
    },
    async deleteOccurrencesFrom(seriesId, month) {
      const gone = store.transactions.filter(
        (t) =>
          t.recurringSeriesId === seriesId &&
          (t.occurrenceMonth ?? "") >= month &&
          isMember(t.organizerId),
      );
      store.transactions = store.transactions.filter((t) => !gone.includes(t));
      return gone.length;
    },
    async updateOccurrencesFrom(seriesId, month, values) {
      const changed = store.transactions.filter(
        (t) =>
          t.recurringSeriesId === seriesId &&
          (t.occurrenceMonth ?? "") >= month &&
          isMember(t.organizerId),
      );
      for (const t of changed) {
        writeGuarded(
          t,
          {
            amountCents: values.amountCents,
            categoryId: values.categoryId,
            description: values.description,
            occurredOn: occurrenceDate(t.occurrenceMonth!, values.dayOfMonth),
            ...(values.ownership !== undefined ? ownershipValues(values.ownership) : {}),
          },
          ["amountCents", "occurredOn"],
        );
      }
      return changed.length;
    },
    async deleteWithOccurrences(seriesId) {
      const found = visibleSeries(seriesId);
      if (!found) return false;
      store.transactions = store.transactions.filter((t) => t.recurringSeriesId !== seriesId);
      store.series = store.series.filter((s) => s !== found);
      return true;
    },
    async hasSeriesBehind(organizerId, month) {
      return store.series.some(
        (s) =>
          s.organizerId === organizerId && isMember(organizerId) && s.lastMaterializedMonth < month,
      );
    },
    async organizersWithSeriesBehind(organizerIds, month) {
      return organizerIds.filter(
        (id) =>
          isMember(id) &&
          store.series.some((s) => s.organizerId === id && s.lastMaterializedMonth < month),
      );
    },
    // Stands for app.ensure_series_month: active members only, the series' author, never beyond
    // 12 months after the current month, never a month already written.
    async ensureMonth(organizerId, month) {
      if (!isMember(organizerId)) throw refused();
      if (month > addMonths(monthOf(store.now()), 12)) return 0;
      let written = 0;
      for (const s of store.series.filter((x) => x.organizerId === organizerId)) {
        for (let m = addMonths(s.lastMaterializedMonth, 1); m <= month; m = addMonths(m, 1)) {
          if (s.endMonth !== null && m >= s.endMonth) break;
          if (
            store.transactions.some(
              (t) => t.recurringSeriesId === s.seriesId && t.occurrenceMonth === m,
            )
          )
            continue;
          store.transactions.push({
            transactionId: randomUUID(),
            organizerId,
            kind: s.kind,
            amountCents: s.amountCents,
            categoryId: s.categoryId,
            occurredOn: occurrenceDate(m, s.dayOfMonth),
            description: s.description,
            authorMembershipId: s.authorMembershipId,
            idempotencyKey: null,
            createdAt: createdNow(),
            recurringSeriesId: s.seriesId,
            occurrenceMonth: m,
            installmentPurchaseId: null,
            installmentNumber: null,
            installmentCount: null,
            // U3 (BR5.1): the restricted copy keeps the series' decision.
            ...copiedOwnership(s),
            ownerEnded: false,
          });
          written += 1;
        }
        if (s.lastMaterializedMonth < month) s.lastMaterializedMonth = month;
      }
      return written;
    },
  };

  const visiblePurchase = (id: string) =>
    store.purchases.find((p) => p.purchaseId === id && isMember(p.organizerId));
  const ownActiveCard = (cardId: string | null) =>
    store.cards.find(
      (c) => c.cardId === cardId && c.personId === personId && c.archivedAt === null,
    );

  const purchases: InstallmentPurchaseRepository = {
    async insertIdempotent(input) {
      const card = ownActiveCard(input.cardId);
      if (
        !isMember(input.organizerId) ||
        !isOwnActiveMembership(input.organizerId, input.authorMembershipId) ||
        !card ||
        card.closingDay !== input.closingDayUsed
      ) {
        throw refused();
      }
      const clash = store.purchases.some(
        (p) =>
          p.authorMembershipId === input.authorMembershipId &&
          p.idempotencyKey === input.idempotencyKey,
      );
      if (clash) return null;
      const { ownership, ...rest } = input;
      const record: InstallmentPurchaseRecord = guarded(
        null,
        {
          ...rest,
          createdAt: createdNow(),
          ...ownershipValues(ownership),
          confirmationStatus: null,
          confirmationAnsweredAt: null,
          confirmationRevision: 0,
        },
        false,
      );
      store.purchases.push(record);
      return { ...record };
    },
    async findByIdempotencyKey(authorMembershipId, key) {
      return (
        store.purchases.find(
          (p) =>
            p.authorMembershipId === authorMembershipId &&
            p.idempotencyKey === key &&
            isMember(p.organizerId),
        ) ?? null
      );
    },
    async findById(purchaseId) {
      return visiblePurchase(purchaseId) ?? null;
    },
    async findWithInstallments(purchaseId) {
      const purchase = visiblePurchase(purchaseId);
      if (!purchase) return null;
      const installments = store.transactions
        .filter((t) => t.installmentPurchaseId === purchaseId)
        .sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0))
        .map((t) => ({
          transactionId: t.transactionId,
          installmentNumber: t.installmentNumber ?? 0,
          amountCents: t.amountCents,
          occurredOn: t.occurredOn,
        }));
      return { purchase, installments };
    },
    async update(purchaseId, changes) {
      const found = visiblePurchase(purchaseId);
      if (!found) return false;
      if (changes.card) {
        const card = store.cards.find(
          (c) => c.cardId === changes.card?.cardId && c.personId === personId,
        );
        if (!card || card.closingDay !== changes.card.closingDayUsed) throw refused();
      }
      const { card, ownership, ...rest } = changes;
      writeGuarded(
        found,
        {
          ...withoutUndefined(rest),
          ...(card ? { cardId: card.cardId, closingDayUsed: card.closingDayUsed } : {}),
          ...(ownership !== undefined ? ownershipValues(ownership) : {}),
        },
        PURCHASE_REOPEN,
      );
      return true;
    },
    // U3 (BR5.3): the purchase and its installments, which keep their ids, each by the trigger.
    async setOwnership(purchaseId, choice) {
      const found = visiblePurchase(purchaseId);
      if (!found) return false;
      writeGuarded(found, ownershipValues(choice), []);
      for (const t of store.transactions) {
        if (t.installmentPurchaseId === purchaseId) writeGuarded(t, ownershipValues(choice), []);
      }
      return true;
    },
    async delete(purchaseId) {
      const found = visiblePurchase(purchaseId);
      if (!found) return false;
      store.transactions = store.transactions.filter((t) => t.installmentPurchaseId !== purchaseId);
      store.purchases = store.purchases.filter((p) => p !== found);
      return true;
    },
    // Stands for app.write_installments: the purchase's author, the months and amounts of
    // BR17.2 and BR17.3, all the installments deleted and written again.
    async writeInstallments(purchaseId) {
      const purchase = visiblePurchase(purchaseId);
      if (!purchase) throw refused();
      const schedule = installmentSchedule({
        purchasedOn: purchase.purchasedOn,
        closingDay: purchase.closingDayUsed,
        totalAmountCents: purchase.totalAmountCents,
        installmentCount: purchase.installmentCount,
      });
      purchase.firstInstallmentMonth = schedule[0]!.month;
      store.transactions = store.transactions.filter((t) => t.installmentPurchaseId !== purchaseId);
      for (const installment of schedule) {
        store.transactions.push({
          transactionId: randomUUID(),
          organizerId: purchase.organizerId,
          kind: "expense",
          amountCents: installment.amountCents,
          categoryId: purchase.categoryId,
          occurredOn: installment.occurredOn,
          description: purchase.description,
          authorMembershipId: purchase.authorMembershipId,
          idempotencyKey: null,
          createdAt: createdNow(),
          recurringSeriesId: null,
          occurrenceMonth: null,
          installmentPurchaseId: purchaseId,
          installmentNumber: installment.number,
          installmentCount: null,
          // U3 (BR5.1): the restricted copy keeps the purchase's decision.
          ...copiedOwnership(purchase),
          ownerEnded: false,
        });
      }
      return schedule.length;
    },
  };

  // Stands for app.delete_organizer_ledger: only the active owner.
  const cleanup: LedgerCleanup = {
    async deleteOrganizerLedger(organizerId) {
      if (ownerOf(organizerId)?.personId !== personId) throw refused();
      store.transactions = store.transactions.filter((t) => t.organizerId !== organizerId);
      store.series = store.series.filter((s) => s.organizerId !== organizerId);
      store.purchases = store.purchases.filter((p) => p.organizerId !== organizerId);
    },
  };

  // Stands for the card policies: only the owner reads, creates and changes her cards.
  const ownCard = (cardId: string) =>
    store.cards.find((c) => c.cardId === cardId && c.personId === personId);
  const cardRecord = (card: StoredCard): CardRecord => ({
    cardId: card.cardId,
    name: card.name,
    closingDay: card.closingDay,
    archivedAt: card.archivedAt,
    createdAt: card.createdAt,
  });
  const changeCard = (cardId: string, values: Partial<CardRecord>) => {
    const found = ownCard(cardId);
    if (!found) return null;
    Object.assign(found, values);
    return cardRecord(found);
  };

  const cards: CardRepository = {
    async insert({ cardId, personId: owner, name, closingDay }) {
      if (owner !== personId) throw refused();
      const card: StoredCard = {
        cardId,
        personId: owner,
        name,
        closingDay,
        archivedAt: null,
        createdAt: new Date(store.now().getTime() + tick()),
      };
      store.cards.push(card);
      return cardRecord(card);
    },
    async listMine(owner) {
      return owner === personId
        ? store.cards.filter((c) => c.personId === owner).map(cardRecord)
        : [];
    },
    async findById(cardId) {
      const found = ownCard(cardId);
      return found ? cardRecord(found) : null;
    },
    rename: async (cardId, name) => changeCard(cardId, { name }),
    changeClosingDay: async (cardId, closingDay) => changeCard(cardId, { closingDay }),
    archive: async (cardId, at) => changeCard(cardId, { archivedAt: at }),
    restore: async (cardId) => changeCard(cardId, { archivedAt: null }),
    // Stands for app.delete_my_cards_on_account_deletion: only with the account deletion mark.
    async deleteMineOnAccountDeletion() {
      if (!accountDeleting) throw refused();
      const mine = store.cards.filter((c) => c.personId === personId).map((c) => c.cardId);
      for (const p of store.purchases) if (p.cardId && mine.includes(p.cardId)) p.cardId = null;
      store.cards = store.cards.filter((c) => c.personId !== personId);
      return mine.length;
    },
    async callerPersonId() {
      return personId;
    },
  };

  // Stands for the invitation policies: active members only, in their own name, shared only.
  const visibleInvitations = (organizerId: string) =>
    isMember(organizerId) ? store.invitations.filter((i) => i.organizerId === organizerId) : [];
  const record = ({
    invitationId,
    organizerId,
    invitedEmail,
    sentAt,
    expiresAt,
  }: StoredInvitation) => ({
    invitationId,
    organizerId,
    invitedEmail,
    sentAt,
    expiresAt,
  });

  const invitations: InvitationRepository = {
    async listPending(organizerId) {
      return visibleInvitations(organizerId)
        .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
        .map(record);
    },
    async findById(organizerId, invitationId) {
      const found = visibleInvitations(organizerId).find((i) => i.invitationId === invitationId);
      return found ? record(found) : null;
    },
    async findByEmail(organizerId, email) {
      const found = visibleInvitations(organizerId).find((i) => i.invitedEmail === email);
      return found ? record(found) : null;
    },
    async insert(input) {
      const organizer = store.organizers.find((o) => o.id === input.organizerId);
      const inviter = store.memberships.find((m) => m.id === input.invitedByMembershipId);
      if (
        !isMember(input.organizerId) ||
        organizer?.kind !== "shared" ||
        inviter?.personId !== personId ||
        inviter.status !== "active"
      ) {
        throw refused();
      }
      const clash = store.invitations.some(
        (i) => i.organizerId === input.organizerId && i.invitedEmail === input.invitedEmail,
      );
      if (clash) return false;
      store.invitations.push({ ...input });
      return true;
    },
    async renew({ organizerId, invitationId, tokenHash, sentAt, expiresAt }) {
      const found = visibleInvitations(organizerId).find((i) => i.invitationId === invitationId);
      if (!found) return false;
      Object.assign(found, { tokenHash, sentAt, expiresAt });
      return true;
    },
    async delete(organizerId, invitationId) {
      const found = visibleInvitations(organizerId).find((i) => i.invitationId === invitationId);
      if (!found) return false;
      store.invitations = store.invitations.filter((i) => i !== found);
      return true;
    },
    async deleteExpired(organizerId, now) {
      const expired = visibleInvitations(organizerId).filter(
        (i) => i.expiresAt.getTime() <= now.getTime(),
      );
      store.invitations = store.invitations.filter((i) => !expired.includes(i));
      return expired.length;
    },
    async accept(tokenHash): Promise<AcceptOutcome> {
      const profile = profileOf(personId);
      if (!profile?.activatedAt) throw refused();
      const found = store.invitations.find((i) => i.tokenHash === tokenHash);
      if (!found) return { outcome: "not_found" };
      if (found.expiresAt.getTime() <= Date.now()) {
        store.invitations = store.invitations.filter(
          (i) => !(i.organizerId === found.organizerId && i.expiresAt.getTime() <= Date.now()),
        );
        return { outcome: "expired" };
      }
      if (found.invitedEmail !== profile.email) {
        return { outcome: "other_email", invitedEmail: found.invitedEmail };
      }
      const already = isMember(found.organizerId);
      if (!already) {
        store.memberships.push({
          id: randomUUID(),
          organizerId: found.organizerId,
          personId,
          displayName: profile.displayName,
          role: "member",
          status: "active",
          joinedAt: new Date(tick()),
          joinedMonth: monthOf(store.now()),
          lastUsedAt: new Date(tick()),
        });
      }
      store.invitations = store.invitations.filter((i) => i !== found);
      return { outcome: already ? "already_member" : "accepted", organizerId: found.organizerId };
    },
    async deleteMine() {
      const email = profileOf(personId)?.email;
      if (!email) throw refused();
      const mine = store.invitations.filter((i) => i.invitedEmail === email);
      store.invitations = store.invitations.filter((i) => !mine.includes(i));
      return mine.length;
    },
  };

  // U7: only the person herself, as RLS on app.policy_acceptance; the same versions twice write
  // nothing (unique person + versions); the acceptance references the profile.
  const acceptances: PolicyAcceptanceRepository = {
    async insert(id, acceptance) {
      if (id !== personId || !profileOf(id)) throw refused();
      const duplicate = store.acceptances.some(
        (a) =>
          a.personId === id &&
          a.policyVersion === acceptance.policyVersion &&
          a.termsVersion === acceptance.termsVersion,
      );
      if (duplicate) return false;
      store.acceptances.push({ acceptanceId: randomUUID(), personId: id, ...acceptance });
      return true;
    },
    async findLatest(id) {
      if (id !== personId) return null;
      const mine = store.acceptances.filter((a) => a.personId === id);
      return mine.sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime())[0] ?? null;
    },
  };

  // U7: stand-ins of app.lock_my_account, app.delete_my_account and
  // app.delete_my_unactivated_account, always on the caller.
  const deletion: AccountDeletionRepository = {
    async lockMine() {
      return !store.removedPeople.includes(personId);
    },
    async deleteMine() {
      if (!accountDeleting) throw refused();
      // Intent 261206, U1: the foreign key of app.income_source on the profile (no cascade):
      // PersonalIncome must have deleted the sources first (BR5.4).
      if (store.incomeSources.some((s) => s.personId === personId)) {
        throw Object.assign(new Error("income sources left"), { code: "23503" });
      }
      // U2: the same for app.income_one_off (BR4.3).
      if (store.incomeOneOffs.some((o) => o.personId === personId)) {
        throw Object.assign(new Error("one-off incomes left"), { code: "23503" });
      }
      // Intent 261206, U4 (NFR3.33): app.starting_wealth and app.membership_exit hold the profile
      // without cascade: PersonalBalance and Organizers must have deleted them first.
      if (
        store.startingWealth.some((w) => w.personId === personId) ||
        store.membershipExits.some((e) => e.personId === personId) ||
        store.balanceSummary.some((s) => s.personId === personId) ||
        store.balanceDirtyLog.some((d) => d.personId === personId)
      ) {
        throw Object.assign(new Error("starting wealth or exits left"), { code: "23503" });
      }
      store.acceptances = store.acceptances.filter((a) => a.personId !== personId);
      store.profiles = store.profiles.filter((p) => p.personId !== personId);
      store.deletionLog = store.deletionLog.filter((l) => l.personId !== personId);
      store.deletionLog.push({ personId, deletedAt: store.now() });
      store.removedPeople.push(personId);
    },
    async deleteMineUnactivated() {
      if (profileOf(personId)) throw refused();
      if (store.removedPeople.includes(personId)) return false;
      store.removedPeople.push(personId);
      return true;
    },
  };

  return {
    profiles,
    organizers,
    memberships,
    invitations,
    categories,
    transactions,
    series,
    purchases,
    cleanup,
    cards,
    acceptances,
    deletion,
  };
}

/** Today in São Paulo for the store's clock. */
export function todayIn(store: InMemoryStore): string {
  return civilDateInSaoPaulo(store.now());
}

// --- PersonalBalance (intent 261206, U4) -----------------------------------------------------

const MONTH_TEXT = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Stands for the 22023 of the restricted reads of U4: a malformed month or an inverted range. */
function checkedMonths(from: string, to: string): void {
  if (!MONTH_TEXT.test(from) || !MONTH_TEXT.test(to) || from > to) {
    throw Object.assign(new Error("invalid month"), { code: "22023" });
  }
}

/** One membership window of the caller (private.my_membership_windows). */
export interface InMemoryMembershipWindow {
  organizerId: string;
  membershipId: string;
  /** Null for the first membership of the organizer: no lower bound. */
  fromMonth: string | null;
  /** Null for an active membership with no later one: no upper bound. */
  toMonth: string | null;
  ended: boolean;
}

/**
 * Stands for private.my_membership_windows: the caller's active memberships and the ones in
 * app.membership_exit, per organizer by joining time; a later membership starts in its joining
 * month and ends the earlier one in the month before (leaving and coming back, BR3.3).
 */
export function myMembershipWindows(
  store: InMemoryStore,
  personId: string,
): InMemoryMembershipWindow[] {
  const participation = [
    ...store.memberships
      .filter((m) => m.personId === personId && m.status === "active")
      .map((m) => ({ ...m, endedMonth: null as string | null, ended: false })),
    ...store.membershipExits
      .filter((e) => e.personId === personId)
      .flatMap((e) => {
        const m = store.memberships.find((x) => x.id === e.membershipId);
        return m ? [{ ...m, endedMonth: e.endedMonth, ended: true }] : [];
      }),
  ];
  const windows: InMemoryMembershipWindow[] = [];
  const organizerIds = [...new Set(participation.map((p) => p.organizerId))];
  for (const organizerId of organizerIds) {
    const ordered = participation
      .filter((p) => p.organizerId === organizerId)
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || (a.id < b.id ? -1 : 1));
    const joinedMonthOf = (m: StoredMembership) => m.joinedMonth ?? monthOf(m.joinedAt);
    ordered.forEach((p, index) => {
      const next = ordered[index + 1];
      const nextBound = next ? addMonths(joinedMonthOf(next), -1) : null;
      const toMonth =
        nextBound === null
          ? p.endedMonth
          : p.endedMonth === null
            ? nextBound
            : p.endedMonth < nextBound
              ? p.endedMonth
              : nextBound;
      windows.push({
        organizerId,
        membershipId: p.id,
        fromMonth: index > 0 ? joinedMonthOf(p) : null,
        toMonth,
        ended: p.ended,
      });
    });
  }
  return windows;
}

/**
 * Stands for app.my_share_inputs (contract 2; NFR2.23, NFR2.24): the expenses of each window,
 * summed by organizer, month, category and rule; the rows of a window that ended come without
 * category, up to the exit month. Ordered as the function: organizer, month, category, rule.
 */
export function myShareInputs(
  store: InMemoryStore,
  personId: string,
  from: string,
  to: string,
): ShareInputRow[] {
  checkedMonths(from, to);
  const sums = new Map<string, ShareInputRow>();
  for (const w of myMembershipWindows(store, personId)) {
    // The function joins app.organizer: a window of a deleted organizer reads nothing.
    const kind = store.organizers.find((o) => o.id === w.organizerId)?.kind;
    if (!kind) continue;
    const lo = w.fromMonth !== null && w.fromMonth > from ? w.fromMonth : from;
    const hi = w.toMonth !== null && w.toMonth < to ? w.toMonth : to;
    if (lo > hi) continue;
    for (const t of store.transactions) {
      if (t.organizerId !== w.organizerId || t.kind !== "expense") continue;
      const month = t.occurredOn.slice(0, 7);
      if (month < lo || month > hi) continue;
      const row: ShareInputRow = {
        organizerId: w.organizerId,
        organizerKind: kind,
        month,
        categoryId: w.ended ? null : t.categoryId,
        amountCents: t.amountCents,
        rule: shareRule({ ...t, organizerKind: kind, viewerMembershipId: w.membershipId }),
        leftOrganizer: w.ended,
      };
      const key = [row.organizerId, row.month, row.categoryId, row.rule, row.leftOrganizer].join(
        "|",
      );
      const sum = sums.get(key);
      if (sum) sum.amountCents += row.amountCents;
      else sums.set(key, row);
    }
  }
  const byText = (a: string | null, b: string | null) =>
    a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1;
  return [...sums.values()].sort(
    (a, b) =>
      byText(a.organizerId, b.organizerId) ||
      byText(a.month, b.month) ||
      byText(a.categoryId, b.categoryId) ||
      byText(a.rule, b.rule),
  );
}

/**
 * Stand-in of StartingWealthRepository: only the person's own row (RLS), written only through
 * app.set_my_starting_wealth (0 to 9.999.999.999, the start month fixed on the first write,
 * BR1.2) and deleted only with the account deletion mark (contract 15).
 */
export function inMemoryStartingWealth(
  store: InMemoryStore,
  personId: string,
  options: { accountDeleting?: () => boolean } = {},
): StartingWealthRepository {
  const mine = () => store.startingWealth.find((w) => w.personId === personId);
  return {
    async find() {
      const row = mine();
      return row ? { amountCents: row.amountCents, startMonth: row.startMonth } : null;
    },
    async save(amountCents) {
      if (!store.profiles.some((p) => p.personId === personId)) throw refused();
      if (!Number.isSafeInteger(amountCents) || amountCents < 0 || amountCents > 9_999_999_999) {
        throw Object.assign(new Error("invalid amount"), { code: "22023" });
      }
      const row = mine();
      if (row) {
        row.amountCents = amountCents;
        return { amountCents, startMonth: row.startMonth, created: false };
      }
      const startMonth = monthOf(store.now());
      store.startingWealth.push({ personId, amountCents, startMonth });
      return { amountCents, startMonth, created: true };
    },
    async deleteOnAccountDeletion() {
      if (!options.accountDeleting?.()) throw refused();
      store.startingWealth = store.startingWealth.filter((w) => w.personId !== personId);
    },
  };
}

// --- PersonalBalance: the stored monthly summary (intent 261206, U4; ADR-012) -----------------

type WatchedRow = Record<string, unknown>;

interface WatchedTable {
  rows: (store: InMemoryStore) => WatchedRow[];
  key: (row: WatchedRow) => string;
  /** What the balance reads of the row: a change of anything else invalidates nothing. */
  signature: (row: WatchedRow) => unknown[];
  invalidate: (store: InMemoryStore, row: WatchedRow) => void;
  /** app.card has only an update trigger. */
  onlyUpdates?: boolean;
}

const asText = (value: unknown) => (value instanceof Date ? value.getTime() : value);

/** Stands for private.balance_people_of: active members and who left from `from` on. */
export function balancePeopleOf(
  store: InMemoryStore,
  organizerId: string,
  from: string | null,
): string[] {
  return [
    ...store.memberships
      .filter((m) => m.organizerId === organizerId && m.status === "active" && m.personId)
      .map((m) => m.personId!),
    ...store.membershipExits
      .filter((e) => e.organizerId === organizerId && (from === null || e.endedMonth >= from))
      .map((e) => e.personId),
  ];
}

/**
 * Stands for private.invalidate_balance (plan Step 22): appends one mark per person from `from`
 * (null: from her start) on; nothing is updated nor deleted. A change only of future months, and a
 * person without a profile, are skipped. Each call stands for its own transaction, so a mark is
 * never skipped because an older one covers it (the read may have seen the older one already).
 */
export function invalidateBalance(
  store: InMemoryStore,
  people: readonly (string | null | undefined)[],
  from: string | null,
): void {
  if (from !== null && from > monthOf(store.now())) return;
  for (const personId of [...new Set(people)].sort()) {
    if (!personId || !store.profiles.some((p) => p.personId === personId)) continue;
    store.balanceDirtySeq += 1;
    store.balanceDirtyLog.push({ seq: store.balanceDirtySeq, personId, fromMonth: from });
  }
}

/** The person's marks as app.my_balance_summary reads them: all stored months stale, or from when. */
function dirtyFrom(store: InMemoryStore, personId: string): { all: boolean; from: string | null } {
  let all = false;
  let from: string | null = null;
  for (const mark of store.balanceDirtyLog) {
    if (mark.personId !== personId) continue;
    if (mark.fromMonth === null) all = true;
    else if (from === null || mark.fromMonth < from) from = mark.fromMonth;
  }
  return { all, from };
}

function invalidateOrganizer(
  store: InMemoryStore,
  organizerId: string,
  from: string | null,
  also: (string | null | undefined)[] = [],
) {
  invalidateBalance(store, [...balancePeopleOf(store, organizerId, from), ...also], from);
}

/** Stands for private.invalidate_balance_partners. */
function invalidatePartners(store: InMemoryStore, personId: string, from: string | null) {
  const shared = new Set(
    store.memberships
      .filter((m) => m.personId === personId && m.status === "active")
      .map((m) => m.organizerId)
      .filter((id) => store.organizers.find((o) => o.id === id)?.kind === "shared"),
  );
  invalidateBalance(
    store,
    [
      personId,
      ...store.memberships
        .filter((m) => shared.has(m.organizerId) && m.status === "active")
        .map((m) => m.personId),
    ],
    from,
  );
}

const sourcePerson = (store: InMemoryStore, sourceId: unknown) =>
  store.incomeSources.find((s) => s.sourceId === sourceId)?.personId;

/** The tables the invalidation triggers of the summary migration watch, with the same rules. */
const WATCHED: WatchedTable[] = [
  {
    rows: (s) => s.transactions as unknown as WatchedRow[],
    key: (r) => String(r.transactionId),
    signature: (r) => [
      r.organizerId,
      r.occurredOn,
      r.amountCents,
      r.kind,
      r.ownership,
      r.ownerMembershipId,
      r.confirmationStatus,
      r.authorMembershipId,
    ],
    invalidate: (s, r) =>
      invalidateOrganizer(s, String(r.organizerId), String(r.occurredOn).slice(0, 7)),
  },
  {
    rows: (s) => s.cards as unknown as WatchedRow[],
    key: (r) => String(r.cardId),
    signature: (r) => [r.closingDay],
    onlyUpdates: true,
    invalidate: (s, r) => {
      const purchases = new Set(
        s.purchases.filter((p) => p.cardId === r.cardId).map((p) => p.purchaseId),
      );
      const first = new Map<string, string>();
      for (const t of s.transactions) {
        if (!t.installmentPurchaseId || !purchases.has(t.installmentPurchaseId)) continue;
        const month = t.occurredOn.slice(0, 7);
        const known = first.get(t.organizerId);
        if (!known || month < known) first.set(t.organizerId, month);
      }
      for (const [organizerId, month] of first) invalidateOrganizer(s, organizerId, month);
    },
  },
  {
    rows: (s) => s.incomeSources as unknown as WatchedRow[],
    key: (r) => String(r.sourceId),
    signature: (r) => [r.personId, r.startMonth, r.endMonth],
    invalidate: (s, r) => invalidatePartners(s, String(r.personId), String(r.startMonth)),
  },
  {
    rows: (s) => s.incomeAmounts as unknown as WatchedRow[],
    key: (r) => `${String(r.sourceId)}|${String(r.fromMonth)}`,
    signature: (r) => [r.amountCents],
    invalidate: (s, r) => {
      const person = sourcePerson(s, r.sourceId);
      if (person) invalidatePartners(s, person, String(r.fromMonth));
    },
  },
  {
    rows: (s) => s.incomeAdjustments as unknown as WatchedRow[],
    key: (r) => `${String(r.sourceId)}|${String(r.month)}`,
    signature: (r) => [r.amountCents],
    invalidate: (s, r) => {
      const person = sourcePerson(s, r.sourceId);
      if (person) invalidatePartners(s, person, String(r.month));
    },
  },
  {
    rows: (s) => s.incomeOneOffs as unknown as WatchedRow[],
    key: (r) => String(r.oneOffId),
    signature: (r) => [r.personId, r.receivedOn, r.amountCents],
    invalidate: (s, r) =>
      invalidatePartners(s, String(r.personId), String(r.receivedOn).slice(0, 7)),
  },
  {
    rows: (s) => s.incomeSettings as unknown as WatchedRow[],
    key: (r) => String(r.membershipId),
    signature: (r) => [r.organizerId, asText(r.consentAcceptedAt), r.visibility],
    invalidate: (s, r) => invalidateOrganizer(s, String(r.organizerId), null),
  },
  {
    rows: (s) => s.memberships as unknown as WatchedRow[],
    key: (r) => String(r.id),
    signature: (r) => [r.organizerId, r.personId, r.status, asText(r.joinedAt), asText(r.endedAt)],
    invalidate: (s, r) =>
      invalidateOrganizer(s, String(r.organizerId), null, [r.personId as string | null]),
  },
  {
    rows: (s) => s.membershipExits as unknown as WatchedRow[],
    key: (r) => String(r.membershipId),
    signature: (r) => [r.personId, r.organizerId, r.endedMonth],
    invalidate: (s, r) => invalidateOrganizer(s, String(r.organizerId), null, [String(r.personId)]),
  },
  {
    rows: (s) => s.snapshots as unknown as WatchedRow[],
    key: (r) => `${String(r.organizerId)}|${String(r.month)}`,
    signature: (r) => [r.splitTotalCents, JSON.stringify(r.shares)],
    invalidate: (s, r) => invalidateOrganizer(s, String(r.organizerId), String(r.month)),
  },
  {
    rows: (s) => s.organizers as unknown as WatchedRow[],
    key: (r) => String(r.id),
    signature: () => [],
    invalidate: (s, r) => invalidateOrganizer(s, String(r.id), null),
  },
  {
    rows: (s) => s.startingWealth as unknown as WatchedRow[],
    key: (r) => String(r.personId),
    signature: (r) => [r.amountCents, r.startMonth],
    invalidate: (s, r) => invalidateBalance(s, [String(r.personId)], null),
  },
];

/**
 * The invalidation triggers of the summary migration, over the doubles: every row written since the
 * last call (inserted, changed in what the balance reads, or deleted) invalidates with the rule of
 * its table, the old row and the new one. The doubles have no concurrency, so applying the rules at
 * the next access to the summary is the same as applying them at each write (NFR8.8). Called by the
 * summary double on every read and write; tests may call it after arranging rows by hand.
 */
export function syncBalanceInvalidation(store: InMemoryStore): void {
  store.balanceShadow ??= WATCHED.map(() => new Map());
  const shadows = store.balanceShadow;
  WATCHED.forEach((table, index) => {
    const shadow = shadows[index]!;
    const seen = new Set<string>();
    for (const row of table.rows(store)) {
      const key = table.key(row);
      seen.add(key);
      const signature = JSON.stringify(table.signature(row).map(asText));
      const before = shadow.get(key);
      if (!before) {
        if (!table.onlyUpdates) table.invalidate(store, row);
      } else if (before.signature !== signature) {
        table.invalidate(store, before.row);
        table.invalidate(store, row);
      }
      shadow.set(key, { signature, row: structuredClone(row) });
    }
    for (const [key, before] of shadow) {
      if (seen.has(key)) continue;
      if (!table.onlyUpdates) table.invalidate(store, before.row);
      shadow.delete(key);
    }
  });
}

/**
 * Stand-in of BalanceSummaryRepository (app.my_balance_summary, app.save_my_balance_summary and
 * the deletion of contract 15), with the same rules: only the person's own rows; the stored months
 * from her smallest mark on are not served; the write refuses when a mark that came after the read
 * reaches a month written (null, or not after the last one), consumes only the marks the read saw
 * and marks again the months after the last one written;
 * never the current month nor one before her start, nothing without a starting wealth.
 */
export function inMemoryBalanceSummary(
  store: InMemoryStore,
  personId: string,
  options: { accountDeleting?: () => boolean } = {},
): BalanceSummaryRepository {
  const copy = (m: StoredMonth): StoredMonth => ({
    ...m,
    organizers: [...m.organizers]
      .map((o) => ({ ...o }))
      .sort((a, b) => (a.organizerId < b.organizerId ? -1 : 1)),
  });
  return {
    async read(month) {
      if (!MONTH_TEXT.test(month))
        throw Object.assign(new Error("invalid month"), { code: "22023" });
      syncBalanceInvalidation(store);
      const start = store.startingWealth.find((w) => w.personId === personId)?.startMonth ?? null;
      const dirty = dirtyFrom(store, personId);
      const fromMonth = dirty.all
        ? start
        : dirty.from !== null && start !== null && dirty.from < start
          ? start
          : dirty.from;
      return {
        fromMonth,
        version: String(store.balanceDirtySeq),
        months: store.balanceSummary
          .filter(
            (s) =>
              s.personId === personId &&
              s.month < month &&
              !dirty.all &&
              (fromMonth === null || s.month < fromMonth),
          )
          .sort((a, b) => (a.month < b.month ? -1 : 1))
          .map((s) => {
            const { month: storedMonth, incomeCents, myExpensesCents, closingCents } = s;
            return copy({
              month: storedMonth,
              incomeCents,
              myExpensesCents,
              closingCents,
              organizers: s.organizers,
            });
          }),
      };
    },
    async save(version, months) {
      syncBalanceInvalidation(store);
      const start = store.startingWealth.find((w) => w.personId === personId)?.startMonth;
      if (!start) return false;
      if (!/^\d+$/.test(version)) {
        throw Object.assign(new Error("invalid version"), { code: "22023" });
      }
      const seen = Number(version);
      const current = monthOf(store.now());
      const byMonth = new Map<string, StoredMonth>();
      for (const m of months) if (m.month < current && m.month >= start) byMonth.set(m.month, m);
      if (byMonth.size === 0) return true;
      const last = [...byMonth.keys()].sort().at(-1)!;
      const mine = store.balanceDirtyLog.filter((d) => d.personId === personId);
      // A mark the read did not see refuses the write only when it reaches a month written
      // (20261208220000): one from a later month says nothing about the months before it.
      const unseen = (d: StoredDirtyMark) => d.seq > seen;
      if (mine.some((d) => unseen(d) && (d.fromMonth === null || d.fromMonth <= last))) {
        return false;
      }
      store.balanceSummary = [
        ...store.balanceSummary.filter((s) => s.personId !== personId || !byMonth.has(s.month)),
        ...[...byMonth.values()].map((m) => ({ personId, ...copy(m) })),
      ];
      // The marks the read saw are consumed; the ones it did not see stay.
      const consumed = mine.filter((d) => !unseen(d));
      store.balanceDirtyLog = store.balanceDirtyLog.filter(
        (d) => d.personId !== personId || unseen(d),
      );
      if (consumed.length > 0) {
        const absorbed = consumed.some((d) => d.fromMonth === null)
          ? start
          : consumed.reduce(
              (low, d) => (d.fromMonth! < low ? d.fromMonth! : low),
              consumed[0]!.fromMonth!,
            );
        const next = addMonths(last, 1);
        const rest = absorbed > next ? absorbed : next;
        if (rest < current) {
          store.balanceDirtySeq += 1;
          store.balanceDirtyLog.push({ seq: store.balanceDirtySeq, personId, fromMonth: rest });
        }
      }
      return true;
    },
    async deleteOnAccountDeletion() {
      if (!options.accountDeleting?.()) throw refused();
      store.balanceSummary = store.balanceSummary.filter((s) => s.personId !== personId);
      store.balanceDirtyLog = store.balanceDirtyLog.filter((d) => d.personId !== personId);
    },
  };
}

// --- IncomeSplit (U6) ----------------------------------------------------------------------

// --- PersonalIncome (intent 261206, U1) ------------------------------------------------------

/**
 * The income of `person` in `month` from her sources (app.person_month_incomes; BR1.9 of U1), with
 * the adjustment of the month of each source in force (U2, BR1.5). One-off incomes never count.
 */
export function personMonthIncome(store: InMemoryStore, person: string, month: string): number {
  const sources = store.incomeSources.filter((s) => s.personId === person);
  const ids = new Set(sources.map((s) => s.sourceId));
  return monthIncome(
    sources,
    store.incomeAmounts.filter((a) => ids.has(a.sourceId)),
    month,
    store.incomeAdjustments.filter((a) => ids.has(a.sourceId) && a.month === month),
  ).totalCents;
}

/** U2 (BR3.6): whether `person` has a source in force in `month` (a row of person_month_incomes). */
export function hasSourceInForce(store: InMemoryStore, person: string, month: string): boolean {
  return store.incomeSources.some((s) => s.personId === person && isInForce(s, month));
}

/**
 * Stand-in of IncomeSourceRepository under RLS: only the person's own sources and amounts. The
 * per-person lock is the check that the profile row exists (MissingProfileError otherwise): the
 * in-memory world runs one operation at a time, so the queue of the lock is trivial here; the
 * integration tests cover the real lock and its order. `accountDeleting` stands for the
 * transaction-local `app.account_deleting` mark (contract 15); without it, deleteAllMine is
 * refused with 42501.
 */
export function inMemoryIncomeSources(
  store: InMemoryStore,
  personId: string,
  options: { accountDeleting?: () => boolean } = {},
): IncomeSourceRepository {
  const mine = () => store.incomeSources.filter((s) => s.personId === personId);
  const find = (sourceId: string) => mine().find((s) => s.sourceId === sourceId);
  const view = (s: StoredIncomeSource): IncomeSource => ({
    sourceId: s.sourceId,
    name: s.name,
    startMonth: s.startMonth,
    endMonth: s.endMonth,
  });
  async function lockMine() {
    if (!store.profiles.some((p) => p.personId === personId)) throw new MissingProfileError();
  }
  return {
    async callerPersonId() {
      return personId;
    },
    lockMine,
    async listMine() {
      const sources = mine().sort(
        (a, b) => a.startMonth.localeCompare(b.startMonth) || a.createdAt - b.createdAt,
      );
      const ids = new Set(sources.map((s) => s.sourceId));
      return {
        sources: sources.map(view),
        amounts: store.incomeAmounts
          .filter((a) => ids.has(a.sourceId))
          .sort(
            (a, b) =>
              a.sourceId.localeCompare(b.sourceId) || a.fromMonth.localeCompare(b.fromMonth),
          )
          .map((a) => ({ ...a })),
      };
    },
    async findMine(sourceId) {
      const found = find(sourceId);
      return found ? view(found) : null;
    },
    async countOpen(currentMonth) {
      return mine().filter((s) => s.endMonth === null || s.endMonth >= currentMonth).length;
    },
    async create(input) {
      await lockMine();
      // The insert policy: a start month up to the current one of São Paulo.
      if (input.startMonth > monthOf(store.now())) throw refused();
      const source: StoredIncomeSource = {
        sourceId: randomUUID(),
        personId,
        name: input.name,
        startMonth: input.startMonth,
        endMonth: null,
        createdAt: (store.clock += 1),
      };
      store.incomeSources.push(source);
      store.incomeAmounts.push({
        sourceId: source.sourceId,
        fromMonth: input.startMonth,
        amountCents: input.amountCents,
      });
      return view(source);
    },
    async setAmount(sourceId, fromMonth, amountCents) {
      await lockMine();
      if (!find(sourceId)) return false;
      const row = store.incomeAmounts.find(
        (a) => a.sourceId === sourceId && a.fromMonth === fromMonth,
      );
      if (row) row.amountCents = amountCents;
      else store.incomeAmounts.push({ sourceId, fromMonth, amountCents });
      return true;
    },
    async setEnd(sourceId, endMonth) {
      await lockMine();
      const found = find(sourceId);
      if (!found) return false;
      found.endMonth = endMonth;
      // U2 (BR1.10): the adjustments after the new end are deleted.
      store.incomeAdjustments = store.incomeAdjustments.filter(
        (a) => a.sourceId !== sourceId || a.month <= endMonth,
      );
      return true;
    },
    async delete(sourceId) {
      await lockMine();
      if (!find(sourceId)) return false;
      store.incomeSources = store.incomeSources.filter((s) => s.sourceId !== sourceId);
      store.incomeAmounts = store.incomeAmounts.filter((a) => a.sourceId !== sourceId);
      // U2: the cascade of the source to its adjustments.
      store.incomeAdjustments = store.incomeAdjustments.filter((a) => a.sourceId !== sourceId);
      return true;
    },
    async deleteAllMine() {
      await lockMine();
      // Contract 15: app.delete_my_income_on_account_deletion refuses outside an account deletion.
      if (!(options.accountDeleting?.() ?? false)) throw refused();
      const ids = new Set(mine().map((s) => s.sourceId));
      // U2 (BR4.3): the one-off incomes and the adjustments first.
      store.incomeOneOffs = store.incomeOneOffs.filter((o) => o.personId !== personId);
      store.incomeAdjustments = store.incomeAdjustments.filter((a) => !ids.has(a.sourceId));
      store.incomeSources = store.incomeSources.filter((s) => !ids.has(s.sourceId));
      store.incomeAmounts = store.incomeAmounts.filter((a) => !ids.has(a.sourceId));
    },
    async monthTotals(from, to) {
      const totals: { month: string; totalCents: number }[] = [];
      for (let month = from; month <= to; month = addMonths(month, 1)) {
        const totalCents = personMonthIncome(store, personId, month);
        if (mine().some((s) => s.startMonth <= month && (s.endMonth ?? month) >= month)) {
          totals.push({ month, totalCents });
        }
      }
      return totals;
    },

    // --- U2 -----------------------------------------------------------------------------
    async sourcesWithDefault(month, sourceIds) {
      const amounts = store.incomeAmounts;
      return sourceIds.flatMap((id) => {
        const found = find(id);
        if (!found) return [];
        let defaultCents: number | null = null;
        let from = "";
        for (const row of amounts) {
          if (row.sourceId === id && row.fromMonth <= month && row.fromMonth > from) {
            from = row.fromMonth;
            defaultCents = row.amountCents;
          }
        }
        return [{ source: view(found), defaultCents }];
      });
    },
    async adjustmentsOf(month) {
      const ids = new Set(mine().map((s) => s.sourceId));
      return store.incomeAdjustments
        .filter((a) => ids.has(a.sourceId) && a.month === month)
        .map((a) => ({ ...a }));
    },
    async upsertAdjustments(month, lines) {
      for (const line of lines) {
        // The `with check` of the insert policy: only on her own source.
        if (!find(line.sourceId)) throw refused();
        if (line.amountCents < 0 || line.amountCents > 999_999_999) {
          throw Object.assign(new Error("check violation"), { code: "23514" });
        }
        const row = store.incomeAdjustments.find(
          (a) => a.sourceId === line.sourceId && a.month === month,
        );
        if (row) row.amountCents = line.amountCents;
        else
          store.incomeAdjustments.push({
            sourceId: line.sourceId,
            month,
            amountCents: line.amountCents,
          });
      }
    },
    async deleteAdjustments(month, sourceIds) {
      const ids = new Set(sourceIds.filter((id) => find(id)));
      store.incomeAdjustments = store.incomeAdjustments.filter(
        (a) => !(ids.has(a.sourceId) && a.month === month),
      );
    },
    async oneOffsOf(month) {
      return store.incomeOneOffs
        .filter((o) => o.personId === personId && o.receivedOn.slice(0, 7) === month)
        .sort((a, b) => a.receivedOn.localeCompare(b.receivedOn) || a.createdAt - b.createdAt)
        .map(oneOffView);
    },
    async insertOneOff(input) {
      // The foreign key to the profile (no cascade): an account already deleted cannot write.
      if (!store.profiles.some((p) => p.personId === personId)) {
        throw Object.assign(new Error("no profile"), { code: "23503" });
      }
      const existing = store.incomeOneOffs.find(
        (o) => o.personId === personId && o.idempotencyKey === input.idempotencyKey,
      );
      if (existing) return oneOffView(existing);
      const row: StoredOneOff = {
        oneOffId: randomUUID(),
        personId,
        receivedOn: input.receivedOn,
        amountCents: input.amountCents,
        description: input.description,
        idempotencyKey: input.idempotencyKey,
        createdAt: (store.clock += 1),
      };
      store.incomeOneOffs.push(row);
      return oneOffView(row);
    },
    async deleteOneOff(oneOffId) {
      const before = store.incomeOneOffs.length;
      store.incomeOneOffs = store.incomeOneOffs.filter(
        (o) => !(o.oneOffId === oneOffId && o.personId === personId),
      );
      return store.incomeOneOffs.length < before;
    },
    async oneOffTotals(from, to) {
      const byMonth = new Map<string, number>();
      for (const o of store.incomeOneOffs) {
        const month = o.receivedOn.slice(0, 7);
        if (o.personId !== personId || month < from || month > to) continue;
        byMonth.set(month, (byMonth.get(month) ?? 0) + o.amountCents);
      }
      return [...byMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, totalCents]) => ({ month, totalCents }));
    },
  };
}

function oneOffView(o: StoredOneOff): OneOffIncome {
  return {
    oneOffId: o.oneOffId,
    receivedOn: o.receivedOn,
    amountCents: o.amountCents,
    description: o.description,
  };
}

// --- IncomeSplit (U6; intent 261206, U1) ------------------------------------------------------

export interface InMemoryIncomeSplit {
  settings: SharingSettingsRepository;
  split: SplitRepository;
}

/**
 * U6 stand-ins of the policies of income_sharing_settings (only the own active membership) and
 * of the restricted functions app.month_split, app.freeze_split_on_exit,
 * app.withdraw_income_consent and app.delete_organizer_income_split, with the profile income of
 * intent 261206 (contract 11). A member is ready with income above zero in the month and the
 * consent; app.month_split answers only what the SQL function answers: the month total only of
 * who chose "amount". The freeze reads the person of an ended membership from its mark
 * (contract 16).
 */
export function inMemoryIncomeSplit(store: InMemoryStore, personId: string): InMemoryIncomeSplit {
  const ownActive = (membershipId: string) =>
    store.memberships.find(
      (m) => m.id === membershipId && m.personId === personId && m.status === "active",
    );
  const isMember = (organizerId: string) =>
    store.memberships.some(
      (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
    );
  const activeIds = (organizerId: string) =>
    store.memberships
      .filter((m) => m.organizerId === organizerId && m.status === "active")
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.id.localeCompare(b.id))
      .map((m) => m.id);
  const isFrozen = (organizerId: string, month: string) =>
    store.snapshots.some((s) => s.organizerId === organizerId && s.month === month);
  const splitTotal = (organizerId: string, month: string) => {
    const { fromDate, toDate } = monthBounds(month);
    return store.transactions
      .filter(
        (t) =>
          t.organizerId === organizerId &&
          t.occurredOn >= fromDate &&
          t.occurredOn < toDate &&
          t.kind === "expense" &&
          // Intent 261206, U3 (BR7.1): private.split_expense_total counts only Dividida.
          t.ownership === "split",
      )
      .reduce((total, t) => total + t.amountCents, 0);
  };
  const stamp = () => new Date(store.now().getTime() + (store.clock += 1)).toISOString();
  const settingsOf = (membershipId: string) =>
    store.incomeSettings.find((s) => s.membershipId === membershipId);
  /** The person of a membership: its own, or the mark of the end (contract 16). */
  const personOf = (membershipId: string) => {
    const membership = store.memberships.find((m) => m.id === membershipId);
    return membership?.personId ?? store.endMarks[membershipId] ?? null;
  };
  const incomeOf = (membershipId: string, month: string) => {
    const person = personOf(membershipId);
    return person ? personMonthIncome(store, person, month) : 0;
  };
  /**
   * BR3.6 (U2, D-01): a source in force in the month and the consent in the organizer; with
   * everyone ready and the incomes adding up to zero, everyone is missing the income.
   */
  const readinessOf = (membershipIds: readonly string[], month: string) =>
    monthReadiness(
      membershipIds.map((id) => {
        const person = personOf(id);
        return {
          hasSource: person !== null && hasSourceInForce(store, person, month),
          hasConsent: settingsOf(id) !== undefined,
          incomeCents: incomeOf(id, month),
        };
      }),
    );
  const proportionalInput = (id: string, month: string) => ({
    id,
    incomeCents: incomeOf(id, month),
    consentAcceptedAt: settingsOf(id)!.consentAcceptedAt.toISOString(),
  });

  /**
   * The freeze of BR2.7 for `participants`: the months up to the current one with split expenses,
   * not frozen yet, where every participant is ready; then the cleanup of `target`'s consent and
   * preference. (The database also starts at the organizer's creation month; the in-memory
   * organizers have no creation time, and only months with split expenses are frozen anyway.)
   */
  function freeze(
    organizerId: string,
    target: string,
    participants: string[],
    reason: FreezeReason,
  ) {
    const current = monthOf(store.now());
    const months = [
      ...new Set(
        store.transactions
          .filter((t) => t.organizerId === organizerId && t.ownership === "split")
          .map((t) => t.occurredOn.slice(0, 7)),
      ),
    ]
      .filter((month) => month <= current && !isFrozen(organizerId, month))
      // BR3.6: everyone ready and a sum above zero (a month whose sum is zero is never frozen).
      .filter((month) => readinessOf(participants, month).ready)
      .filter((month) => splitTotal(organizerId, month) > 0)
      .sort();
    if (participants.length < 2) months.length = 0;
    for (const month of months) {
      const total = splitTotal(organizerId, month);
      const shares = splitProportionally(
        total,
        participants.map((id) => proportionalInput(id, month)),
      );
      store.snapshots.push({
        organizerId,
        month,
        splitTotalCents: total,
        frozenAt: stamp(),
        reasonMembershipId: target,
        reason,
        shares: shares.map((s) => ({
          membershipId: s.id,
          proportionBasisPoints: s.proportionBasisPoints,
          shareCents: s.shareCents,
        })),
      });
    }
    store.incomeSettings = store.incomeSettings.filter((s) => s.membershipId !== target);
    delete store.endMarks[target];
    return months.length;
  }

  function liveAnswer(organizerId: string, month: string): MonthSplitAnswer {
    const ids = activeIds(organizerId);
    const total = splitTotal(organizerId, month);
    const { reasons, ready } = readinessOf(ids, month);
    const incomeSum = ids.reduce((sum, id) => sum + incomeOf(id, month), 0);
    const missing = !ready;
    const status = missing ? "missing" : total === 0 ? "no-split" : "complete";
    const shares = missing
      ? []
      : splitProportionally(
          total,
          ids.map((id) => proportionalInput(id, month)),
        );
    return {
      status,
      month,
      splitTotalCents: total,
      frozen: null,
      members: ids.map((id, index) => {
        const reason = reasons[index] ?? null;
        const shown = settingsOf(id)?.visibility === "amount";
        const share = shares.find((s) => s.id === id);
        return {
          membershipId: id,
          // BR3.6: ready and the incomes adding up to more than zero.
          reported: reason === null && incomeSum > 0,
          missingReason: reason,
          incomeCents: shown ? incomeOf(id, month) : null,
          proportionBasisPoints: share ? share.proportionBasisPoints : null,
          shareCents: share && status === "complete" ? share.shareCents : null,
        };
      }),
    };
  }

  const settings: SharingSettingsRepository = {
    async findOwn(membershipId) {
      if (!ownActive(membershipId)) return null;
      return settingsOf(membershipId) ?? null;
    },
    // BR3.1: "proportion" and the server's time; a second time changes nothing.
    async giveConsent(input) {
      const membership = ownActive(input.membershipId);
      if (!membership || membership.organizerId !== input.organizerId) throw refused();
      if (settingsOf(input.membershipId)) return false;
      store.incomeSettings.push({
        ...input,
        visibility: "proportion",
        consentAcceptedAt: new Date(store.now().getTime() + (store.clock += 1)),
      });
      return true;
    },
    async updateVisibility(membershipId, visibility) {
      const found = ownActive(membershipId)
        ? store.incomeSettings.find((s) => s.membershipId === membershipId)
        : undefined;
      if (found) found.visibility = visibility;
      return found !== undefined;
    },
  };

  const split: SplitRepository = {
    async monthSplit(organizerId, month) {
      if (!isMember(organizerId)) throw refused();
      const snapshot = store.snapshots.find(
        (s) => s.organizerId === organizerId && s.month === month,
      );
      if (!snapshot) return liveAnswer(organizerId, month);
      return {
        status: "frozen",
        month,
        splitTotalCents: snapshot.splitTotalCents,
        frozen: {
          reason: snapshot.reason,
          reasonMembershipId: snapshot.reasonMembershipId,
          frozenAt: snapshot.frozenAt,
        },
        members: snapshot.shares.map((s) => ({
          membershipId: s.membershipId,
          reported: true,
          missingReason: null,
          incomeCents: null,
          proportionBasisPoints: s.proportionBasisPoints,
          shareCents: s.shareCents,
        })),
      };
    },
    async findFrozen(organizerId, month) {
      if (!isMember(organizerId)) return null;
      const snapshot = store.snapshots.find(
        (s) => s.organizerId === organizerId && s.month === month,
      );
      return snapshot
        ? { reason: snapshot.reason, reasonMembershipId: snapshot.reasonMembershipId }
        : null;
    },
    // Stands for app.freeze_split_on_exit (BR2.7), in its three cases: an ended membership with
    // its consent and its mark is frozen; one without consent left is a repetition (0); an
    // active one, or an ended one with consent and no mark, is refused. (Only the database can
    // tell the transaction an end happened in: the integration tests cover that.)
    async freezeOnExit(membershipId, reason) {
      const target = store.memberships.find((m) => m.id === membershipId);
      if (!target || target.status !== "ended") throw refused();
      if (!settingsOf(membershipId)) return 0;
      if (!store.endMarks[membershipId]) throw refused();
      return freeze(
        target.organizerId,
        membershipId,
        [...activeIds(target.organizerId), membershipId],
        reason,
      );
    },
    async withdrawConsent(organizerId) {
      const mine = store.memberships.find(
        (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
      );
      if (!mine) throw refused();
      return freeze(organizerId, mine.id, activeIds(organizerId), "consent-withdrawn");
    },
    async deleteOrganizerIncomeSplit(organizerId) {
      const owner = store.memberships.find(
        (m) =>
          m.organizerId === organizerId &&
          m.personId === personId &&
          m.role === "owner" &&
          m.status === "active",
      );
      if (!owner) throw refused();
      store.snapshots = store.snapshots.filter((s) => s.organizerId !== organizerId);
      store.incomeSettings = store.incomeSettings.filter((s) => s.organizerId !== organizerId);
    },
    // U2 (BR3.5): app.my_month_split_targets — the shared organizers where the caller has an
    // active membership with the consent, and whether the month is frozen there. (The database
    // also leaves out organizers created after the month; the in-memory organizers have no
    // creation time, as in the freeze above.)
    async monthTargets(month) {
      return store.memberships
        .filter((m) => m.personId === personId && m.status === "active")
        .filter((m) => settingsOf(m.id) !== undefined)
        .flatMap((m) => {
          const organizer = store.organizers.find((o) => o.id === m.organizerId);
          return organizer?.kind === "shared"
            ? [
                {
                  organizerId: organizer.id,
                  organizerName: organizer.name,
                  frozen: isFrozen(organizer.id, month),
                },
              ]
            : [];
        })
        .sort(
          (a, b) =>
            a.organizerName.localeCompare(b.organizerName) ||
            a.organizerId.localeCompare(b.organizerId),
        );
    },
    // Intent 261206, U4: stands for app.my_month_splits (contract 11), in the order of BR3.2.
    async myMonthSplits(from, to) {
      checkedMonths(from, to);
      const exits = new Set(
        store.membershipExits.filter((e) => e.personId === personId).map((e) => e.membershipId),
      );
      const rows: MyMonthSplitRow[] = [];
      const windows = myMembershipWindows(store, personId)
        .filter((w) => !w.ended)
        .sort((a, b) => (a.organizerId < b.organizerId ? -1 : 1));
      for (const w of windows) {
        const organizer = store.organizers.find((o) => o.id === w.organizerId);
        if (organizer?.kind !== "shared") continue;
        const bounds = [from, w.fromMonth ?? from];
        if (organizer.createdAt) bounds.push(monthOf(organizer.createdAt));
        const lo = bounds.sort().at(-1)!;
        const active = activeIds(w.organizerId).length;
        for (const month of monthRange(lo, to)) {
          const base = { organizerId: w.organizerId, month };
          const snapshot = store.snapshots.find(
            (s) => s.organizerId === w.organizerId && s.month === month,
          );
          if (snapshot) {
            const share =
              snapshot.shares.find((s) => s.membershipId === w.membershipId) ??
              snapshot.shares.find((s) => exits.has(s.membershipId));
            rows.push({
              ...base,
              status: "frozen",
              proportionBasisPoints: share?.proportionBasisPoints ?? 0,
              shareCents: share?.shareCents ?? 0,
              hasSplitExpenses: snapshot.splitTotalCents > 0,
            });
          } else if (active < 2) {
            rows.push({
              ...base,
              status: "no-split",
              hasSplitExpenses: splitTotal(w.organizerId, month) > 0,
            });
          } else {
            const answer = liveAnswer(w.organizerId, month);
            const hasSplitExpenses = answer.splitTotalCents > 0;
            if (answer.status === "missing") {
              rows.push({
                ...base,
                status: "waiting",
                hasSplitExpenses,
                missing: answer.members.flatMap((m) =>
                  m.missingReason
                    ? [
                        {
                          label:
                            store.memberships.find((x) => x.id === m.membershipId)?.displayName ??
                            "",
                          reason: m.missingReason,
                          isCaller: m.membershipId === w.membershipId,
                        },
                      ]
                    : [],
                ),
              });
            } else {
              const me = answer.members.find((m) => m.membershipId === w.membershipId);
              rows.push({
                ...base,
                status: "complete",
                proportionBasisPoints: me?.proportionBasisPoints ?? 0,
                shareCents: me?.shareCents ?? 0,
                hasSplitExpenses,
              });
            }
          }
        }
      }
      return rows;
    },
    // U4: stands for app.my_left_month_splits (contract 11; NFR2.24 (2)).
    async myLeftMonthSplits(from, to) {
      checkedMonths(from, to);
      const rows: MyLeftMonthSplitRow[] = [];
      for (const w of myMembershipWindows(store, personId).filter((x) => x.ended)) {
        const organizer = store.organizers.find((o) => o.id === w.organizerId);
        // The function joins app.organizer: a deleted organizer has no months.
        if (!organizer) continue;
        const bounds = [from, w.fromMonth ?? from];
        if (organizer.createdAt) bounds.push(monthOf(organizer.createdAt));
        const lo = bounds.sort().at(-1)!;
        const hi = w.toMonth !== null && w.toMonth < to ? w.toMonth : to;
        for (const month of monthRange(lo, hi)) {
          const snapshot = store.snapshots.find(
            (s) => s.organizerId === w.organizerId && s.month === month,
          );
          if (!snapshot) {
            rows.push({ organizerId: w.organizerId, month, status: "not-frozen" });
            continue;
          }
          const share = snapshot.shares.find((s) => s.membershipId === w.membershipId);
          rows.push({
            organizerId: w.organizerId,
            month,
            status: "frozen",
            proportionBasisPoints: share?.proportionBasisPoints ?? 0,
            shareCents: share?.shareCents ?? 0,
          });
        }
      }
      return rows.sort((a, b) =>
        a.organizerId === b.organizerId
          ? a.month < b.month
            ? -1
            : 1
          : a.organizerId < b.organizerId
            ? -1
            : 1,
      );
    },
  };

  return { settings, split };
}
