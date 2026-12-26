// In-memory repositories for the domain and application unit tests (unit-test-instructions:
// "portas falsas em memória"). They mimic what the person can see under RLS: rows of the
// organizers where she has an active membership. Used only by tests.
import { randomUUID } from "node:crypto";
import type { AccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import {
  type AdminOverviewV1,
  FUNNEL_METRICS_V1,
  type FunnelMetricV1,
  type JobRunV1,
  type RecordedMetricV1,
} from "@/admin-insights/contracts/admin-insights-port.v1";
import {
  type AdminInsightsRepository,
  InvalidSeriesDaysError,
  isSeriesDays,
} from "@/admin-insights/infrastructure/admin-insights-repository";
import type {
  BenefitKindV1,
  BenefitUsageRowV1,
  BenefitV1,
} from "@/benefits/contracts/benefits-port.v1";
import { BenefitRefusedError, benefitErrorOf } from "@/benefits/infrastructure/benefit-errors";
import type { BenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import type { PaidWithBenefitV2 } from "@/ledger/contracts/ledger-port.v2";
import type { CardShareEndReason } from "@/cards/domain/card-share";
import {
  type GuestShareItem,
  guestShare,
  type SplitMemberShare,
  type SplitSubtotal,
} from "@/cards/domain/guest-share";
import {
  countingMonth as countingMonthOf,
  invoiceMonth as invoiceMonthOf,
} from "@/cards/domain/invoice-month";
import type { CardRecord, CardRepository, MyCardRow } from "@/cards/infrastructure/card-repository";
import type { CardShareRepository } from "@/cards/infrastructure/card-share-repository";
import { CardsRefusedError, cardsErrorOf } from "@/cards/infrastructure/cards-errors";
import type { InvoiceRecordRepository } from "@/cards/infrastructure/invoice-record-repository";
import {
  type InvoiceItemRow,
  type InvoiceRepository,
  InvoiceSumMismatchError,
} from "@/cards/infrastructure/invoice-repository";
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
import { SavingsRefusedError, savingsErrorOf } from "@/savings/infrastructure/savings-errors";
import type { SavingsRepository } from "@/savings/infrastructure/savings-repository";
import { splitProportionally } from "@/shared-kernel/money";
import {
  addMonths,
  civilDateInSaoPaulo,
  dateInMonth,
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
  createdAt: Date;
}

/** Intent 261206, U5: app.card_share. */
export interface StoredCardShare {
  id: string;
  cardId: string;
  ownerPersonId: string;
  /** Null only once ended by the guest's account deletion. */
  guestPersonId: string | null;
  status: "invited" | "active" | "refused" | "cancelled" | "ended";
  endReason: CardShareEndReason | null;
  /** A logical clock, for the order of the invitations. */
  invitedAt: number;
}

/** Intent 261206, U5: app.invoice_payment. */
export interface StoredInvoicePayment {
  id: string;
  cardId: string;
  invoiceMonth: string;
  amountCents: number;
  paidOn: string;
  recordedByPersonId: string;
  idempotencyKey: string;
  createdAt: number;
}

/** Intent 261206, U5: app.invoice_transfer. */
export interface StoredInvoiceTransfer {
  id: string;
  cardId: string;
  invoiceMonth: string;
  guestPersonId: string | null;
  amountCents: number;
  transferredOn: string;
  recordedByPersonId: string | null;
  idempotencyKey: string;
  createdAt: number;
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
  /** Intent 261206, U5. */
  cardShares: StoredCardShare[];
  invoicePayments: StoredInvoicePayment[];
  invoiceTransfers: StoredInvoiceTransfer[];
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
  /** Intent 261206, U6: app.savings_box and app.savings_movement. */
  savingsBoxes: StoredSavingsBox[];
  savingsMovements: StoredSavingsMovement[];
  /** Intent 261206, U7: app.benefit and app.benefit_recharge. */
  benefits: StoredBenefit[];
  benefitRecharges: StoredBenefitRecharge[];
  /** What the invalidation saw of each watched table at its last run (syncBalanceInvalidation). */
  balanceShadow?: Map<string, { signature: string; row: Record<string, unknown> }>[];
  /**
   * Intent 261213-pre-release-admin: private.admin (person ids), private.daily_metric, and the
   * rows of private.request_metric, private.job_run_log and the application counter of
   * private.invite_quota the panel reads.
   */
  admins: string[];
  dailyMetrics: StoredDailyMetric[];
  requestMetrics: StoredRequestMetric[];
  jobRuns: JobRunV1[];
  inviteCounts: StoredInviteCount[];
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

/** Intent 261206, U6: a savings box (app.savings_box). */
export interface StoredSavingsBox {
  boxId: string;
  personId: string;
  name: string;
  currentValueCents: number;
  archivedAt: Date | null;
  createdAt: number;
}

/** Intent 261206, U6: an investment or a redemption (app.savings_movement). */
export interface StoredSavingsMovement {
  movementId: string;
  boxId: string;
  personId: string;
  kind: "invest" | "redeem";
  amountCents: number;
  /** "YYYY-MM-DD". */
  occurredOn: string;
  /** "YYYY-MM". */
  month: string;
  idempotencyKey: string;
  createdAt: number;
}

/** Intent 261206, U7: a benefit of a person (app.benefit). */
export interface StoredBenefit {
  benefitId: string;
  personId: string;
  kind: BenefitKindV1;
  name: string;
  archived: boolean;
  createdAt: number;
}

/** Intent 261206, U7: a recharge of a benefit (app.benefit_recharge). */
export interface StoredBenefitRecharge {
  rechargeId: string;
  benefitId: string;
  personId: string;
  amountCents: number;
  /** "YYYY-MM-DD". */
  rechargedOn: string;
  idempotencyKey: string;
  createdAt: number;
}

/** Intent 261213: one row of private.daily_metric. */
export interface StoredDailyMetric extends RecordedMetricV1 {
  recordedAt: Date;
}

/** Intent 261213: one row of private.request_metric (the Brasília day of the request). */
export interface StoredRequestMetric {
  day: string;
  route: string;
  outcome: string;
  durationMs: number;
}

/** Intent 261213: the application counter of private.invite_quota of one UTC day. */
export interface StoredInviteCount {
  utcDay: string;
  count: number;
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
    cardShares: [],
    invoicePayments: [],
    invoiceTransfers: [],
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
    savingsBoxes: [],
    savingsMovements: [],
    benefits: [],
    benefitRecharges: [],
    admins: [],
    dailyMetrics: [],
    requestMetrics: [],
    jobRuns: [],
    inviteCounts: [],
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
  /** Intent 261206, U5: the Cards module. */
  cards: CardRepository;
  cardShares: CardShareRepository;
  invoices: InvoiceRepository;
  invoiceRecords: InvoiceRecordRepository;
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

/**
 * Intent 261206, U7: the stored "Pago com" of a row, as its author sees it (the benefit and its
 * kind); the reads mask it for anyone else (NFR2.50). An unknown benefit is the trigger's 23514.
 */
export function paidWithOf(store: InMemoryStore, benefitId: string | null): PaidWithBenefitV2 {
  if (benefitId === null) return null;
  const found = store.benefits.find((b) => b.benefitId === benefitId);
  if (!found) throw paidWithRefusal();
  return { benefitId, kind: found.kind };
}

/** The raw benefit id of a stored mark (the store never holds "other"). */
export function markIdOf(mark: PaidWithBenefitV2 | undefined): string | null {
  return mark && mark !== "other" ? mark.benefitId : null;
}

/**
 * NFR3.53: app.ensure_series_month copies the mark while the series' author is active and the
 * benefit is not archived.
 */
function copiedPaidWith(store: InMemoryStore, series: RecurringSeriesRecord): PaidWithBenefitV2 {
  const author = store.memberships.find((m) => m.id === series.authorMembershipId);
  if (author?.status !== "active" || series.paidWithBenefitId === null) return null;
  const found = store.benefits.find((b) => b.benefitId === series.paidWithBenefitId);
  return found && !found.archived ? { benefitId: found.benefitId, kind: found.kind } : null;
}

/** The refusals of zz_paid_with_benefit_guard, translated as the repositories translate them. */
function paidWithRefusal(code: "23514" | "42501" = "23514"): LedgerRefusedError {
  const message =
    code === "23514" ? "benefit.notUsable" : "paid_with_benefit: only the author changes the mark";
  return new LedgerRefusedError(ledgerErrorOf({ code, message })!);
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
      store.profiles.push({
        ...profile,
        createdAt: profile.activatedAt,
        welcomeDeferredAt: null,
        usageMode: null,
        firstStepsDismissedAt: null,
      });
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
    // Intent 261220: stands for app.set_my_usage_mode (FR1.2, FR5.6): it may change.
    async setMyUsageMode(mode) {
      const profile = profileOf(personId);
      if (!profile) throw refused();
      profile.usageMode = mode;
      return mode;
    },
    // Intent 261220: stands for app.dismiss_my_first_steps (FR5.4): the first moment stays.
    async dismissMyFirstSteps() {
      const profile = profileOf(personId);
      if (!profile) throw refused();
      profile.firstStepsDismissedAt ??= new Date(store.now().getTime());
      return profile.firstStepsDismissedAt;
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
    // Intent 261206, U7 (NFR2.50): only the author's own benefit shows; anyone else reads "other".
    paidWithBenefit: maskedFor(t.paidWithBenefit),
  });
  const maskedFor = (mark: PaidWithBenefitV2 | undefined): PaidWithBenefitV2 => {
    const id = markIdOf(mark);
    if (id === null) return null;
    const found = store.benefits.find((b) => b.benefitId === id);
    return found?.personId === personId ? { benefitId: id, kind: found.kind } : "other";
  };
  const personOfMembership = (membershipId: string) =>
    store.memberships.find((m) => m.id === membershipId)?.personId ?? null;
  /**
   * Intent 261206, U7: stands for zz_paid_with_benefit_guard (NFR2.46), run on the row as it would
   * be written. Only the author changes the mark (42501); a mark must be an active benefit of the
   * author on an expense "Só minha" or of Pessoal, without a card (23514). An update that changes
   * neither the mark nor the ownership nor the card is not checked (NFR3.54).
   */
  function paidWithChecked(
    old: { mark: string | null; ownership: Ownership | null; cardId: string | null } | null,
    next: {
      mark: string | null;
      ownership: Ownership | null;
      cardId: string | null;
      authorMembershipId: string;
    },
  ): void {
    const author = personOfMembership(next.authorMembershipId);
    if (old !== null && old.mark !== next.mark && author !== personId) {
      throw paidWithRefusal("42501");
    }
    if (next.mark === null) return;
    if (
      old !== null &&
      old.mark === next.mark &&
      old.ownership === next.ownership &&
      old.cardId === next.cardId
    ) {
      return;
    }
    const found = store.benefits.find((b) => b.benefitId === next.mark);
    const usable =
      found !== undefined &&
      !found.archived &&
      found.personId === author &&
      (next.ownership === "author" || next.ownership === null) &&
      next.cardId === null;
    if (!usable) throw paidWithRefusal();
  }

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
  // Intent 261206, U5 (BR3.4; Q1): every month reader counts an expense in its counting month,
  // as countingIn of the repository: the first day of that month inside [fromDate, toDate).
  const countingIn = (t: TransactionRecord, fromDate: string, toDate: string) => {
    const first = `${countingMonthOfRecord(t)}-01`;
    return first >= fromDate && first < toDate;
  };
  const inPeriod = (
    t: TransactionRecord,
    input: { organizerId: string; fromDate: string; toDate: string },
  ) => t.organizerId === input.organizerId && countingIn(t, input.fromDate, input.toDate);

  // --- Intent 261206, U5: stands for the card policies and app.transaction_card_guard ---
  /** The policy of app.card: the owner, or the guest of an active share (NFR2.30). */
  const readableCard = (cardId: string | null) =>
    store.cards.find(
      (c) =>
        c.cardId === cardId &&
        (c.personId === personId || isActiveCardGuest(store, c.cardId, personId)),
    );
  /** A card the caller uses, not archived (steps (3) and (4) of the two card triggers). */
  const usableCard = (cardId: string | null) => {
    const card = readableCard(cardId);
    return card && card.archivedAt === null ? card : undefined;
  };
  /** app.card_closing_day_for: a card already used in the organizer, by an active member. */
  const closingDayFor = (cardId: string, organizerId: string) => {
    if (!isMember(organizerId)) return null;
    const used =
      store.transactions.some((t) => t.cardId === cardId && t.organizerId === organizerId) ||
      store.purchases.some((p) => p.cardId === cardId && p.organizerId === organizerId);
    return used ? (store.cards.find((c) => c.cardId === cardId)?.closingDay ?? null) : null;
  };
  /** Steps (4) to (6) of app.transaction_card_guard, for a row that is not an installment. */
  function cardGuarded(
    old: TransactionRecord | null,
    next: TransactionRecord,
  ): Pick<TransactionRecord, "cardId" | "invoiceMonth"> {
    if (next.cardId !== null && (old === null || next.cardId !== old.cardId)) {
      const card = usableCard(next.cardId);
      if (!card) throw ledgerRefusal("42501");
      return {
        cardId: card.cardId,
        invoiceMonth: invoiceMonthOf(next.occurredOn, card.closingDay),
      };
    }
    if (old !== null && next.cardId !== null && next.occurredOn !== old.occurredOn) {
      const closing = closingDayFor(next.cardId, next.organizerId);
      if (closing === null) throw ledgerRefusal("42501");
      return { cardId: next.cardId, invoiceMonth: invoiceMonthOf(next.occurredOn, closing) };
    }
    if (old === null || next.cardId === null) return { cardId: null, invoiceMonth: null };
    return { cardId: old.cardId, invoiceMonth: old.invoiceMonth };
  }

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
      const { ownership, cardId, paidWithBenefitId, ...rest } = input;
      const draft: TransactionRecord = {
        ...rest,
        paidWithBenefit: paidWithOf(store, paidWithBenefitId ?? null),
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
        cardId: cardId ?? null,
        invoiceMonth: null,
      };
      const record: TransactionRecord = guarded(
        null,
        { ...draft, ...cardGuarded(null, draft) },
        false,
      );
      paidWithChecked(null, {
        mark: paidWithBenefitId ?? null,
        ownership: record.ownership,
        cardId: record.cardId,
        authorMembershipId: record.authorMembershipId,
      });
      store.transactions.push(record);
      return withCount(record);
    },
    // U3: stands for the column privilege on ownership and the named membership.
    async setOwnership(transactionId, choice) {
      const found = visibleTransaction(transactionId);
      if (!found) return null;
      const mark = markIdOf(found.paidWithBenefit);
      paidWithChecked(
        { mark, ownership: found.ownership, cardId: found.cardId },
        {
          mark,
          ownership: choice.ownership,
          cardId: found.cardId,
          authorMembershipId: found.authorMembershipId,
        },
      );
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
    // Intent 261206, U7: stands for app.my_benefit_usage (BR1.7, NFR2.47).
    async benefitUsage(benefitId, month) {
      return benefitUsageOf(store, personId, benefitId, month);
    },
    // U4 (BR5.4): the expenses of the caller's active organizers in [fromDate, toDate).
    async listMyMonthExpenses(fromDate, toDate) {
      const mine = new Set(myActiveMemberships().map((m) => m.organizerId));
      return store.transactions
        .filter(
          (t) => mine.has(t.organizerId) && t.kind === "expense" && countingIn(t, fromDate, toDate),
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
      const { ownership, cardId, paidWithBenefitId, ...rest } = changes;
      const next: TransactionRecord = {
        ...found,
        ...withoutUndefined(rest),
        ...(cardId !== undefined ? { cardId } : {}),
      };
      // U5 (NFR2.34): an installment never changes its card outside its purchase.
      const card = found.installmentPurchaseId
        ? { cardId: found.cardId, invoiceMonth: found.invoiceMonth }
        : cardGuarded(found, next);
      // Intent 261206, U7: the mark is checked on the row as it would be written (NFR2.46).
      const oldMark = markIdOf(found.paidWithBenefit);
      const mark = paidWithBenefitId !== undefined ? paidWithBenefitId : oldMark;
      paidWithChecked(
        { mark: oldMark, ownership: found.ownership, cardId: found.cardId },
        {
          mark,
          ownership: ownership !== undefined ? ownership.ownership : found.ownership,
          cardId: card.cardId,
          authorMembershipId: found.authorMembershipId,
        },
      );
      writeGuarded(
        found,
        {
          ...withoutUndefined(rest),
          ...card,
          ...(ownership !== undefined ? ownershipValues(ownership) : {}),
          ...(paidWithBenefitId !== undefined
            ? { paidWithBenefit: paidWithOf(store, paidWithBenefitId) }
            : {}),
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
          const month = countingMonthOfRecord(t);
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
      return (
        store.transactions
          .filter(
            (t) =>
              organizerIds.includes(t.organizerId) &&
              isMember(t.organizerId) &&
              countingIn(t, fromDate, toDate),
          )
          .sort(
            (a, b) =>
              a.organizerId.localeCompare(b.organizerId) ||
              a.occurredOn.localeCompare(b.occurredOn) ||
              a.createdAt.localeCompare(b.createdAt),
          )
          // U5 (NFR2.37): the card's name through the left join, only when the caller reads it.
          .map((t) => ({ ...withCount(t), cardName: readableCard(t.cardId)?.name ?? null }))
      );
    },
    async findMonthRange(organizerIds) {
      const rows = store.transactions.filter(
        (t) => organizerIds.includes(t.organizerId) && isMember(t.organizerId),
      );
      const firstDate = rows.map((t) => t.occurredOn).sort()[0];
      // U5 (BR3.4): the last end is the newest counting month (its first day).
      const lastDate = rows
        .map((t) => `${countingMonthOfRecord(t)}-01`)
        .sort()
        .at(-1);
      return firstDate && lastDate ? { firstDate, lastDate } : null;
    },
    async sumByOrganizer(organizerIds, fromDate, toDate) {
      const totals = new Map<string, { expenseCents: number; outsideTotalCents: number }>();
      for (const t of store.transactions) {
        if (!organizerIds.includes(t.organizerId) || !isMember(t.organizerId)) continue;
        if (!countingIn(t, fromDate, toDate) || t.kind !== "expense") continue;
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
        .filter((t) => t.organizerId === organizerId && countingIn(t, fromDate, toDate))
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
      const { ownership, paidWithBenefitId, ...rest } = input;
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
          paidWithBenefitId: paidWithBenefitId ?? null,
        },
        false,
      );
      paidWithChecked(null, {
        mark: record.paidWithBenefitId,
        ownership: record.ownership,
        cardId: null,
        authorMembershipId: record.authorMembershipId,
      });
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
      paidWithChecked(
        { mark: found.paidWithBenefitId, ownership: found.ownership, cardId: null },
        {
          mark:
            rest.paidWithBenefitId !== undefined ? rest.paidWithBenefitId : found.paidWithBenefitId,
          ownership: ownership !== undefined ? ownership.ownership : found.ownership,
          cardId: null,
          authorMembershipId: found.authorMembershipId,
        },
      );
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
      const mark = found.paidWithBenefitId;
      paidWithChecked(
        { mark, ownership: found.ownership, cardId: null },
        {
          mark,
          ownership: choice.ownership,
          cardId: null,
          authorMembershipId: found.authorMembershipId,
        },
      );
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
      for (const t of changed) {
        const mark = markIdOf(t.paidWithBenefit);
        paidWithChecked(
          { mark, ownership: t.ownership, cardId: t.cardId },
          {
            mark,
            ownership: choice.ownership,
            cardId: t.cardId,
            authorMembershipId: t.authorMembershipId,
          },
        );
        writeGuarded(t, ownershipValues(choice), []);
      }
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
        const oldMark = markIdOf(t.paidWithBenefit);
        const mark = values.paidWithBenefitId !== undefined ? values.paidWithBenefitId : oldMark;
        paidWithChecked(
          { mark: oldMark, ownership: t.ownership, cardId: t.cardId },
          {
            mark,
            ownership: values.ownership !== undefined ? values.ownership.ownership : t.ownership,
            cardId: t.cardId,
            authorMembershipId: t.authorMembershipId,
          },
        );
        writeGuarded(
          t,
          {
            amountCents: values.amountCents,
            categoryId: values.categoryId,
            description: values.description,
            occurredOn: occurrenceDate(t.occurrenceMonth!, values.dayOfMonth),
            ...(values.ownership !== undefined ? ownershipValues(values.ownership) : {}),
            ...(values.paidWithBenefitId !== undefined
              ? { paidWithBenefit: paidWithOf(store, values.paidWithBenefitId) }
              : {}),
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
            // U5 (BR3.1): an occurrence of a series never has a card.
            cardId: null,
            invoiceMonth: null,
            // Intent 261206, U7 (NFR3.53): the mark of the series, while its author is active.
            paidWithBenefit: copiedPaidWith(store, s),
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
  const purchases: InstallmentPurchaseRepository = {
    async insertIdempotent(input) {
      if (
        !isMember(input.organizerId) ||
        !isOwnActiveMembership(input.organizerId, input.authorMembershipId)
      ) {
        throw refused();
      }
      // U5 (NFR2.34): app.installment_purchase_card_guard (3) — a card the caller uses, not
      // archived; the closing day is the card's, whatever was sent.
      const card = usableCard(input.cardId);
      if (!card) throw ledgerRefusal("42501");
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
          closingDayUsed: card.closingDay,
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
      const { card, ownership, ...rest } = changes;
      // U5 (NFR2.34): app.installment_purchase_card_guard — another card is one the caller uses,
      // with its closing day (3); a new date takes the card's current closing day (4); else the
      // card and the closing day are kept (5).
      let cardValues: { cardId: string | null; closingDayUsed: number };
      if (card && card.cardId !== found.cardId) {
        const used = usableCard(card.cardId);
        if (!used) throw ledgerRefusal("42501");
        cardValues = { cardId: used.cardId, closingDayUsed: used.closingDay };
      } else if (
        rest.purchasedOn !== undefined &&
        rest.purchasedOn !== found.purchasedOn &&
        found.cardId !== null
      ) {
        const closing = closingDayFor(found.cardId, found.organizerId);
        if (closing === null) throw ledgerRefusal("42501");
        cardValues = { cardId: found.cardId, closingDayUsed: closing };
      } else {
        cardValues = { cardId: found.cardId, closingDayUsed: found.closingDayUsed };
      }
      writeGuarded(
        found,
        {
          ...withoutUndefined(rest),
          ...cardValues,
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
          // U5 (NFR2.34 (2)): the purchase's card and the month of the installment's own date.
          cardId: purchase.cardId,
          invoiceMonth: installment.occurredOn.slice(0, 7),
          // Intent 261206, U7 (BR2.2): an installment is never paid with a benefit.
          paidWithBenefit: null,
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

  // Intent 261206, U5: the Cards module (card, card_share, invoice_payment, invoice_transfer and
  // their functions), over the same store, with the same rules (NFR8.11).
  const { cards, cardShares, invoices, invoiceRecords } = inMemoryCards(
    store,
    personId,
    () => accountDeleting,
  );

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
    cardShares,
    invoices,
    invoiceRecords,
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
      // Intent 261206, U7 (BR2.3, NFR3.50): an expense paid with a benefit counts zero.
      if (markIdOf(t.paidWithBenefit) !== null) continue;
      // Intent 261206, U5 (BR3.4): the month of each expense is its counting month.
      const month = countingMonthOfRecord(t);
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
      // Intent 261206, U5: the card columns are watched too, and the month is the counting one.
      r.cardId,
      r.invoiceMonth,
    ],
    invalidate: (s, r) =>
      invalidateOrganizer(
        s,
        String(r.organizerId),
        countingMonthOfRecord(r as unknown as TransactionRecord),
      ),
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
  /**
   * Intent 261206, U5: stands for private.month_split_core, without the caller guard, with the
   * internal key leftoverRank (NFR2.31), for the invoice's guest share.
   */
  core(organizerId: string, month: string): SplitCoreAnswer;
}

/** What private.month_split_core answers that the guest share reads (U5). */
export interface SplitCoreAnswer {
  status: string;
  splitTotalCents: number;
  members: SplitMemberShare[];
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
    return store.transactions
      .filter(
        (t) =>
          t.organizerId === organizerId &&
          // Intent 261206, U5 (BR3.4): private.split_expense_total by counting_month.
          countingMonthOfRecord(t) === month &&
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

  /**
   * U5: private.month_split_core with leftoverRank: in an open month the order of the CTE `c`
   * (largest income, earliest consent, membership id); in a frozen month the order of its
   * shares (proportion desc, membership id).
   */
  function core(organizerId: string, month: string): SplitCoreAnswer {
    const snapshot = store.snapshots.find(
      (s) => s.organizerId === organizerId && s.month === month,
    );
    if (snapshot) {
      const ordered = [...snapshot.shares].sort(
        (a, b) =>
          b.proportionBasisPoints - a.proportionBasisPoints ||
          (a.membershipId < b.membershipId ? -1 : a.membershipId > b.membershipId ? 1 : 0),
      );
      return {
        status: "frozen",
        splitTotalCents: snapshot.splitTotalCents,
        members: ordered.map((s, index) => ({
          membershipId: s.membershipId,
          shareCents: s.shareCents,
          proportionBasisPoints: s.proportionBasisPoints,
          leftoverRank: index + 1,
        })),
      };
    }
    const live = liveAnswer(organizerId, month);
    const consentOf = (id: string) => settingsOf(id)?.consentAcceptedAt.toISOString() ?? null;
    const ranked = [...live.members].sort((a, b) => {
      const income = incomeOf(b.membershipId, month) - incomeOf(a.membershipId, month);
      if (income !== 0) return income;
      const ca = consentOf(a.membershipId);
      const cb = consentOf(b.membershipId);
      if (ca !== cb) return ca === null ? 1 : cb === null ? -1 : ca < cb ? -1 : 1;
      return a.membershipId < b.membershipId ? -1 : a.membershipId > b.membershipId ? 1 : 0;
    });
    return {
      status: live.status,
      splitTotalCents: live.splitTotalCents,
      members: ranked.map((m, index) => ({
        membershipId: m.membershipId,
        shareCents: m.shareCents,
        proportionBasisPoints: m.proportionBasisPoints,
        leftoverRank: index + 1,
      })),
    };
  }

  return { settings, split, core };
}

// --- Cards (intent 261206, U5) ---------------------------------------------------------------

/** Intent 261206, U5 (BR3.4; Q1): the counting month of a stored expense, as the trigger's (7). */
export function countingMonthOfRecord(t: Pick<TransactionRecord, "occurredOn" | "invoiceMonth">) {
  return countingMonthOf(t.occurredOn, t.invoiceMonth);
}

/** Stands for app.is_active_card_guest. */
export function isActiveCardGuest(store: InMemoryStore, cardId: string, personId: string) {
  return store.cardShares.some(
    (s) => s.cardId === cardId && s.guestPersonId === personId && s.status === "active",
  );
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Stands for private.person_label: her name in a shared organizer of both, by name then id. */
function personLabel(store: InMemoryStore, viewer: string, person: string): string | null {
  const organizerOf = (id: string) => store.organizers.find((o) => o.id === id);
  const found = store.memberships
    .filter(
      (them) =>
        them.personId === person &&
        them.status === "active" &&
        organizerOf(them.organizerId)?.kind === "shared" &&
        store.memberships.some(
          (me) =>
            me.organizerId === them.organizerId && me.personId === viewer && me.status === "active",
        ),
    )
    .sort((a, b) => {
      const oa = organizerOf(a.organizerId)!;
      const ob = organizerOf(b.organizerId)!;
      return byText(oa.name, ob.name) || byText(oa.id, ob.id);
    })[0];
  if (!found) return null;
  return (
    found.displayName ?? store.profiles.find((p) => p.personId === person)?.displayName ?? null
  );
}

/** Stands for private.card_eligible_guests: the other active members of her shared organizers. */
function eligibleGuestsOf(store: InMemoryStore, owner: string) {
  const rows: { personId: string; displayName: string; organizerId: string; name: string }[] = [];
  for (const mine of store.memberships) {
    if (mine.personId !== owner || mine.status !== "active") continue;
    const organizer = store.organizers.find((o) => o.id === mine.organizerId);
    if (organizer?.kind !== "shared") continue;
    for (const other of store.memberships) {
      if (
        other.organizerId !== organizer.id ||
        other.status !== "active" ||
        !other.personId ||
        other.personId === owner
      ) {
        continue;
      }
      rows.push({
        personId: other.personId,
        displayName:
          other.displayName ??
          store.profiles.find((p) => p.personId === other.personId)?.displayName ??
          "",
        organizerId: organizer.id,
        name: organizer.name,
      });
    }
  }
  return rows;
}

/** A refusal of a Cards function as the repositories raise it, translated (NFR7.25). */
function cardsRefusal(code: string, message = ""): CardsRefusedError {
  return new CardsRefusedError(cardsErrorOf(Object.assign(new Error(message), { code }))!);
}

const isMonthText = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/**
 * Intent 261206, U5 (NFR8.11): the Cards repositories over the store, with the rules of the
 * policies and functions of the migration: the card's policy (the owner writes, the owner and the
 * active guest read), the share functions with their states, app.my_cards, app.card_invoice built
 * with the domain (guestShare over private.month_split_core), the payment and the transfer with
 * their keys, and the two reactions. Refusals come translated, as cardsRefusalsTranslated does;
 * the reactions' refusals are not (they are not translated in the database path either).
 */
export function inMemoryCards(
  store: InMemoryStore,
  personId: string,
  accountDeleting: () => boolean,
): {
  cards: CardRepository;
  cardShares: CardShareRepository;
  invoices: InvoiceRepository;
  invoiceRecords: InvoiceRecordRepository;
} {
  const tick = () => (store.clock += 1);
  const ownCard = (cardId: string) =>
    store.cards.find((c) => c.cardId === cardId && c.personId === personId);
  const readable = (cardId: string) =>
    store.cards.find(
      (c) =>
        c.cardId === cardId &&
        (c.personId === personId || isActiveCardGuest(store, cardId, personId)),
    );
  const record = (card: StoredCard): CardRecord => ({
    cardId: card.cardId,
    name: card.name,
    closingDay: card.closingDay,
    archivedAt: card.archivedAt,
  });
  const change = (cardId: string, values: Partial<CardRecord>) => {
    const found = ownCard(cardId);
    if (!found) return null;
    Object.assign(found, values);
    return record(found);
  };
  const membershipActive = (organizerId: string, who: string) =>
    store.memberships.some(
      (m) => m.organizerId === organizerId && m.personId === who && m.status === "active",
    );
  const monthTotal = (cardId: string, month: string) =>
    store.transactions
      .filter((t) => t.cardId === cardId && t.invoiceMonth === month)
      .reduce((sum, t) => sum + t.amountCents, 0);
  const monthPaid = (cardId: string, month: string) =>
    store.invoicePayments
      .filter((p) => p.cardId === cardId && p.invoiceMonth === month)
      .reduce((sum, p) => sum + p.amountCents, 0);
  const statusOf = (paid: number, total: number) =>
    paid === 0 ? "open" : paid < total ? "partially-paid" : "paid";

  /** Stands for private.card_guest_share, through the domain's guestShare (NFR8.11). */
  function guestShareOf(
    cardId: string,
    month: string,
    owner: string,
    guest: string | null,
    reader: string,
  ) {
    if (guest === null) return guestShare(false, [], []);
    const exitsOf = (organizerId: string) =>
      store.membershipExits.filter((e) => e.organizerId === organizerId && e.personId === guest);
    const guestMemberships = (organizerId: string) => [
      ...store.memberships
        .filter((m) => m.organizerId === organizerId && m.personId === guest)
        .map((m) => m.id),
      ...exitsOf(organizerId).map((e) => e.membershipId),
    ];
    const items: (GuestShareItem & { authorExempt: boolean })[] = [];
    for (const t of store.transactions) {
      if (t.cardId !== cardId || t.invoiceMonth !== month) continue;
      const organizer = store.organizers.find((o) => o.id === t.organizerId);
      if (!organizer) continue;
      const mine = guestMemberships(t.organizerId);
      const ownerActive = membershipActive(t.organizerId, owner);
      const authorIsGuest = mine.includes(t.authorMembershipId);
      items.push({
        organizerId: t.organizerId,
        organizerKind: organizer.kind,
        amountCents: t.amountCents,
        ownership: t.ownership,
        confirmationStatus: t.confirmationStatus,
        guestInOrganizer:
          membershipActive(t.organizerId, guest) ||
          exitsOf(t.organizerId).some((e) => e.endedMonth >= month),
        guestPersonal: organizer.kind === "personal" && organizer.personalOwnerId === guest,
        ownerActiveInOrganizer: ownerActive,
        authorIsGuest,
        namedIsGuest: t.ownerMembershipId !== null && mine.includes(t.ownerMembershipId),
        authorExempt: !ownerActive && authorIsGuest,
      });
    }
    const subtotals = new Map<string, number>();
    for (const item of items) {
      if (
        item.organizerKind === "shared" &&
        item.ownership === "split" &&
        item.guestInOrganizer &&
        !item.authorExempt
      ) {
        subtotals.set(item.organizerId, (subtotals.get(item.organizerId) ?? 0) + item.amountCents);
      }
    }
    const split = inMemoryIncomeSplit(store, reader);
    const splits: SplitSubtotal[] = [...subtotals]
      .sort(([a], [b]) => byText(a, b))
      .map(([organizerId, subtotalCents]) => {
        const answer = split.core(organizerId, month);
        const active = store.memberships.find(
          (m) => m.organizerId === organizerId && m.personId === guest && m.status === "active",
        );
        let guestMembershipId = active?.id ?? null;
        if (answer.status === "frozen") {
          const ended = new Set(exitsOf(organizerId).map((e) => e.membershipId));
          const inSnapshot = answer.members
            .filter((m) => m.membershipId === guestMembershipId || ended.has(m.membershipId))
            .sort((a, b) =>
              a.membershipId === guestMembershipId
                ? -1
                : b.membershipId === guestMembershipId
                  ? 1
                  : 0,
            )[0];
          guestMembershipId = inSnapshot?.membershipId ?? null;
        }
        return {
          organizerId,
          name: store.organizers.find((o) => o.id === organizerId)?.name ?? "",
          subtotalCents,
          splitStatus: answer.status,
          splitTotalCents: answer.splitTotalCents,
          members: answer.members,
          activeMembers: store.memberships.filter(
            (m) => m.organizerId === organizerId && m.status === "active",
          ).length,
          guestMembershipId,
          readerActive: membershipActive(organizerId, reader),
        };
      });
    return guestShare(true, items, splits);
  }

  const cards: CardRepository = {
    async insert({ cardId, personId: owner, name, closingDay }) {
      if (owner !== personId) throw cardsRefusal("42501");
      if (closingDay < 1 || closingDay > 31) throw cardsRefusal("23514");
      const card: StoredCard = {
        cardId,
        personId: owner,
        name,
        closingDay,
        archivedAt: null,
        createdAt: new Date(store.now().getTime() + tick()),
      };
      store.cards.push(card);
      return record(card);
    },
    update: async (cardId, { name, closingDay }) => change(cardId, { name, closingDay }),
    archive: async (cardId, at) => change(cardId, { archivedAt: at }),
    restore: async (cardId) => change(cardId, { archivedAt: null }),
    // Stands for app.my_cards: her own (with the open share) and the ones she is the active
    // guest of, each with the invoice of the current month; own first, archived last.
    async myCards() {
      const month = monthOf(store.now());
      const rows: MyCardRow[] = [];
      for (const card of store.cards) {
        let role: "owner" | "guest";
        let share: StoredCardShare | undefined;
        if (card.personId === personId) {
          role = "owner";
          share = store.cardShares.find(
            (s) => s.cardId === card.cardId && (s.status === "invited" || s.status === "active"),
          );
        } else {
          role = "guest";
          share = store.cardShares.find(
            (s) =>
              s.cardId === card.cardId && s.guestPersonId === personId && s.status === "active",
          );
          if (!share) continue;
        }
        const partner = role === "owner" ? (share?.guestPersonId ?? null) : card.personId;
        const total = monthTotal(card.cardId, month);
        rows.push({
          cardId: card.cardId,
          name: card.name,
          closingDay: card.closingDay,
          archived: card.archivedAt !== null,
          role,
          shareStatus: share ? (share.status as "invited" | "active") : null,
          partnerLabel: partner ? personLabel(store, personId, partner) : null,
          invoiceMonth: month,
          invoiceTotalCents: total,
          invoiceStatus: statusOf(monthPaid(card.cardId, month), total),
        });
      }
      return rows.sort(
        (a, b) =>
          Number(a.archived) - Number(b.archived) ||
          Number(a.role !== "owner") - Number(b.role !== "owner") ||
          byText(a.name.toLowerCase(), b.name.toLowerCase()) ||
          byText(a.cardId, b.cardId),
      );
    },
    async closingDayOf(cardId) {
      const card = readable(cardId);
      return card && card.archivedAt === null ? card.closingDay : null;
    },
    // Stands for app.cards_on_membership_ended (BR2.6): the person from the mark of the end.
    async onMembershipEnded(membershipId) {
      const target = store.memberships.find((m) => m.id === membershipId);
      if (!target || target.status !== "ended") throw refused();
      const person =
        store.endMarks[membershipId] ??
        store.membershipExits.find((e) => e.membershipId === membershipId)?.personId;
      if (!person) throw refused();
      const shareOrganizer = (owner: string, guest: string | null) =>
        store.memberships.some(
          (a) =>
            a.personId === owner &&
            a.status === "active" &&
            store.organizers.find((o) => o.id === a.organizerId)?.kind === "shared" &&
            store.memberships.some(
              (b) =>
                b.organizerId === a.organizerId && b.personId === guest && b.status === "active",
            ),
        );
      let count = 0;
      for (const s of store.cardShares) {
        if (s.status !== "invited" && s.status !== "active") continue;
        if (s.ownerPersonId !== person && s.guestPersonId !== person) continue;
        if (shareOrganizer(s.ownerPersonId, s.guestPersonId)) continue;
        if (s.status === "active") {
          Object.assign(s, { status: "ended", endReason: "no-shared-organizer" });
        } else {
          s.status = "cancelled";
        }
        count += 1;
      }
      return count;
    },
    // Stands for app.cards_on_account_deleted (BR8.2, BR3.6), in its order.
    async onAccountDeleted() {
      if (!accountDeleting()) throw refused();
      for (const s of store.cardShares) {
        if (s.guestPersonId !== personId) continue;
        Object.assign(s, {
          status: "ended",
          endReason: s.endReason ?? "account-deleted",
          guestPersonId: null,
        });
      }
      for (const x of store.invoiceTransfers) {
        if (x.recordedByPersonId === personId) x.recordedByPersonId = null;
        if (x.guestPersonId === personId) x.guestPersonId = null;
      }
      const mine = new Set(store.cards.filter((c) => c.personId === personId).map((c) => c.cardId));
      // The purchases lose the card and keep their month (step (1) of the two triggers).
      for (const t of store.transactions) if (t.cardId && mine.has(t.cardId)) t.cardId = null;
      for (const p of store.purchases) if (p.cardId && mine.has(p.cardId)) p.cardId = null;
      store.cardShares = store.cardShares.filter((s) => !mine.has(s.cardId));
      store.invoicePayments = store.invoicePayments.filter((p) => !mine.has(p.cardId));
      store.invoiceTransfers = store.invoiceTransfers.filter((x) => !mine.has(x.cardId));
      store.cards = store.cards.filter((c) => !mine.has(c.cardId));
      return mine.size;
    },
    async callerPersonId() {
      return personId;
    },
  };

  const cardShares: CardShareRepository = {
    // Stands for app.invite_to_card (BR2.1, BR2.2).
    async invite(cardId, guestPersonId) {
      const card = ownCard(cardId);
      if (!card || card.archivedAt !== null) throw cardsRefusal("P0002");
      if (!eligibleGuestsOf(store, personId).some((g) => g.personId === guestPersonId)) {
        throw cardsRefusal("P0002");
      }
      const open = store.cardShares.some(
        (s) => s.cardId === cardId && (s.status === "invited" || s.status === "active"),
      );
      if (open) throw cardsRefusal("23505");
      const id = randomUUID();
      store.cardShares.push({
        id,
        cardId,
        ownerPersonId: personId,
        guestPersonId,
        status: "invited",
        endReason: null,
        invitedAt: tick(),
      });
      return id;
    },
    // Stands for app.answer_card_invite (BR2.3): her latest invitation of the card.
    async answer(cardId, accept) {
      const share = store.cardShares
        .filter((s) => s.cardId === cardId && s.guestPersonId === personId)
        .sort((a, b) => b.invitedAt - a.invitedAt || byText(b.id, a.id))[0];
      if (!share) throw cardsRefusal("P0002");
      if (share.status !== "invited") throw cardsRefusal("23505");
      share.status = accept ? "active" : "refused";
    },
    // Stands for app.cancel_card_invite (BR2.4).
    async cancel(cardId) {
      const share = store.cardShares.find(
        (s) =>
          s.cardId === cardId &&
          s.ownerPersonId === personId &&
          (s.status === "invited" || s.status === "active"),
      );
      if (!share) throw cardsRefusal("P0002");
      if (share.status !== "invited") throw cardsRefusal("23505");
      share.status = "cancelled";
    },
    // Stands for app.end_card_share (BR2.5).
    async end(cardId) {
      const share = store.cardShares.find(
        (s) =>
          s.cardId === cardId &&
          s.status === "active" &&
          (s.ownerPersonId === personId || s.guestPersonId === personId),
      );
      if (!share) throw cardsRefusal("P0002");
      Object.assign(share, {
        status: "ended",
        endReason: share.ownerPersonId === personId ? "owner-stopped" : "guest-left",
      });
    },
    // Stands for app.my_card_invites (NFR2.29): only with the owner's name as she sees it.
    async myInvites() {
      return store.cardShares
        .filter((s) => s.guestPersonId === personId && s.status === "invited")
        .sort((a, b) => b.invitedAt - a.invitedAt || byText(a.id, b.id))
        .flatMap((s) => {
          const card = store.cards.find((c) => c.cardId === s.cardId);
          const ownerLabel = personLabel(store, personId, s.ownerPersonId);
          return card && ownerLabel
            ? [{ cardId: card.cardId, cardName: card.name, ownerLabel }]
            : [];
        });
    },
    // Stands for app.my_card_eligible_guests (NFR2.36): once per person, first organizer by name.
    async eligibleGuests(cardId) {
      if (!ownCard(cardId)) throw cardsRefusal("P0002");
      const byPerson = new Map<string, { personId: string; displayName: string; o: string[] }>();
      const sorted = eligibleGuestsOf(store, personId).sort(
        (a, b) => byText(a.name, b.name) || byText(a.organizerId, b.organizerId),
      );
      for (const g of sorted) {
        if (!byPerson.has(g.personId)) {
          byPerson.set(g.personId, {
            personId: g.personId,
            displayName: g.displayName,
            o: [g.name],
          });
        }
      }
      return [...byPerson.values()]
        .sort(
          (a, b) =>
            byText(a.displayName.toLowerCase(), b.displayName.toLowerCase()) ||
            byText(a.personId, b.personId),
        )
        .map((g) => ({ personId: g.personId, displayName: g.displayName, organizerName: g.o[0]! }));
    },
  };

  const invoices: InvoiceRepository = {
    // Stands for app.card_invoice (contract 13), with the invariant of the total (NFR3.34).
    async read(cardId, month) {
      if (!isMonthText(month)) throw cardsRefusal("22023");
      const card = store.cards.find((c) => c.cardId === cardId);
      if (!card || (card.personId !== personId && !isActiveCardGuest(store, cardId, personId))) {
        throw cardsRefusal("42501");
      }
      const owner = card.personId;
      const guest =
        store.cardShares.find((s) => s.cardId === cardId && s.status === "active")?.guestPersonId ??
        null;
      const rows = store.transactions.filter(
        (t) => t.cardId === cardId && t.invoiceMonth === month,
      );
      const visible = rows.filter((t) => membershipActive(t.organizerId, personId));
      const totalCents = rows.reduce((sum, t) => sum + t.amountCents, 0);
      const notVisibleSumCents = rows
        .filter((t) => !visible.includes(t))
        .reduce((sum, t) => sum + t.amountCents, 0);
      const organizerOf = (id: string) => store.organizers.find((o) => o.id === id)!;
      const visibleItems: InvoiceItemRow[] = visible
        .sort((a, b) => {
          const oa = organizerOf(a.organizerId);
          const ob = organizerOf(b.organizerId);
          return (
            byText(ob.kind, oa.kind) ||
            byText(oa.name, ob.name) ||
            byText(oa.id, ob.id) ||
            byText(b.occurredOn, a.occurredOn) ||
            byText(b.createdAt, a.createdAt) ||
            byText(b.transactionId, a.transactionId)
          );
        })
        .map((t) => {
          const organizer = organizerOf(t.organizerId);
          const shared = organizer.kind === "shared";
          const count = t.installmentPurchaseId
            ? store.purchases.find((p) => p.purchaseId === t.installmentPurchaseId)
                ?.installmentCount
            : undefined;
          return {
            transactionId: t.transactionId,
            occurredOn: t.occurredOn,
            description: t.description,
            categoryId: t.categoryId,
            amountCents: t.amountCents,
            installment:
              t.installmentPurchaseId && t.installmentNumber !== null && count !== undefined
                ? { number: t.installmentNumber, count }
                : null,
            organizerId: organizer.id,
            organizerName: organizer.name,
            organizerKind: organizer.kind,
            ownership: shared ? t.ownership : null,
            ownerDisplayName:
              shared && t.ownership === "member"
                ? (store.memberships.find((m) => m.id === t.ownerMembershipId)?.displayName ?? null)
                : null,
            confirmationStatus: shared ? t.confirmationStatus : null,
          };
        });
      const itemsSum = visibleItems.reduce((sum, item) => sum + item.amountCents, 0);
      if (totalCents !== itemsSum + notVisibleSumCents) throw new InvoiceSumMismatchError();
      const payments = store.invoicePayments
        .filter((p) => p.cardId === cardId && p.invoiceMonth === month)
        .sort(
          (a, b) => byText(b.paidOn, a.paidOn) || b.createdAt - a.createdAt || byText(b.id, a.id),
        );
      const transfers = store.invoiceTransfers
        .filter(
          (x) =>
            x.cardId === cardId &&
            x.invoiceMonth === month &&
            (owner === personId || x.guestPersonId === personId),
        )
        .sort(
          (a, b) =>
            byText(b.transferredOn, a.transferredOn) ||
            b.createdAt - a.createdAt ||
            byText(b.id, a.id),
        );
      const paidCents = payments.reduce((sum, p) => sum + p.amountCents, 0);
      const share = guestShareOf(cardId, month, owner, guest, personId);
      return {
        totalCents,
        visibleItems,
        notVisibleSumCents,
        guestShareCents: share.shareCents,
        guestSharePartial: share.partial,
        waitingOrganizers: share.waitingOrganizers,
        paidCents,
        transferredCents: transfers
          .filter((x) => guest !== null && x.guestPersonId === guest)
          .reduce((sum, x) => sum + x.amountCents, 0),
        status: statusOf(paidCents, totalCents),
        payments: payments.map((p) => ({
          paymentId: p.id,
          paidOn: p.paidOn,
          amountCents: p.amountCents,
          mine: p.recordedByPersonId === personId,
        })),
        transfers: transfers.map((x) => ({
          transferId: x.id,
          transferredOn: x.transferredOn,
          amountCents: x.amountCents,
          recordedByLabel:
            x.recordedByPersonId === null || x.recordedByPersonId === personId
              ? null
              : personLabel(store, personId, x.recordedByPersonId),
          mine: x.recordedByPersonId === personId,
          current: guest !== null && x.guestPersonId === guest,
        })),
      };
    },
  };

  /** The checks the two record functions share (NFR2.32, NFR2.33). */
  function checkRecord(input: { invoiceMonth: string; amountCents: number; on: string }) {
    if (!isMonthText(input.invoiceMonth)) throw cardsRefusal("22023");
    if (
      !Number.isSafeInteger(input.amountCents) ||
      input.amountCents < 1 ||
      input.amountCents > 9_999_999_999
    ) {
      throw cardsRefusal("22023");
    }
    if (input.on > todayIn(store)) throw cardsRefusal("22023", "date.future");
  }

  const invoiceRecords: InvoiceRecordRepository = {
    // Stands for app.record_invoice_payment (BR5.1, BR5.2).
    async recordPayment(input) {
      checkRecord(input);
      if (!ownCard(input.cardId)) throw cardsRefusal("P0002");
      const existing = store.invoicePayments.find(
        (p) => p.recordedByPersonId === personId && p.idempotencyKey === input.idempotencyKey,
      );
      let recordId: string;
      if (existing) {
        if (
          existing.cardId !== input.cardId ||
          existing.invoiceMonth !== input.invoiceMonth ||
          existing.amountCents !== input.amountCents ||
          existing.paidOn !== input.on
        ) {
          throw cardsRefusal("22023", "idempotency.mismatch");
        }
        recordId = existing.id;
      } else {
        recordId = randomUUID();
        store.invoicePayments.push({
          id: recordId,
          cardId: input.cardId,
          invoiceMonth: input.invoiceMonth,
          amountCents: input.amountCents,
          paidOn: input.on,
          recordedByPersonId: personId,
          idempotencyKey: input.idempotencyKey,
          createdAt: tick(),
        });
      }
      const over =
        monthPaid(input.cardId, input.invoiceMonth) - monthTotal(input.cardId, input.invoiceMonth);
      return { recordId, replayed: existing !== undefined, overCents: Math.max(0, over) };
    },
    // Stands for app.delete_invoice_payment (BR5.3): only the owner of the card.
    async deletePayment(paymentId) {
      const found = store.invoicePayments.find(
        (p) => p.id === paymentId && ownCard(p.cardId) !== undefined,
      );
      if (!found) throw cardsRefusal("P0002");
      store.invoicePayments = store.invoicePayments.filter((p) => p !== found);
    },
    // Stands for app.record_invoice_transfer (BR6.3, BR6.5): always of the active guest.
    async recordTransfer(input) {
      checkRecord(input);
      const share = store.cardShares.find(
        (s) =>
          s.cardId === input.cardId &&
          s.status === "active" &&
          (s.ownerPersonId === personId || s.guestPersonId === personId),
      );
      if (!share) throw cardsRefusal("P0002");
      const existing = store.invoiceTransfers.find(
        (x) => x.recordedByPersonId === personId && x.idempotencyKey === input.idempotencyKey,
      );
      let recordId: string;
      if (existing) {
        if (
          existing.cardId !== input.cardId ||
          existing.invoiceMonth !== input.invoiceMonth ||
          existing.amountCents !== input.amountCents ||
          existing.transferredOn !== input.on
        ) {
          throw cardsRefusal("22023", "idempotency.mismatch");
        }
        recordId = existing.id;
      } else {
        recordId = randomUUID();
        store.invoiceTransfers.push({
          id: recordId,
          cardId: input.cardId,
          invoiceMonth: input.invoiceMonth,
          guestPersonId: share.guestPersonId,
          amountCents: input.amountCents,
          transferredOn: input.on,
          recordedByPersonId: personId,
          idempotencyKey: input.idempotencyKey,
          createdAt: tick(),
        });
      }
      const transferred = store.invoiceTransfers
        .filter(
          (x) =>
            x.cardId === input.cardId &&
            x.invoiceMonth === input.invoiceMonth &&
            x.guestPersonId === share.guestPersonId,
        )
        .reduce((sum, x) => sum + x.amountCents, 0);
      const guestPart = guestShareOf(
        input.cardId,
        input.invoiceMonth,
        share.ownerPersonId,
        share.guestPersonId,
        personId,
      ).shareCents;
      return {
        recordId,
        replayed: existing !== undefined,
        overCents: Math.max(0, transferred - guestPart),
      };
    },
    // Stands for app.delete_invoice_transfer (BR6.6): only who recorded it.
    async deleteTransfer(transferId) {
      const found = store.invoiceTransfers.find(
        (x) => x.id === transferId && x.recordedByPersonId === personId,
      );
      if (!found) throw cardsRefusal("P0002");
      store.invoiceTransfers = store.invoiceTransfers.filter((x) => x !== found);
    },
  };

  return { cards, cardShares, invoices, invoiceRecords };
}

// --- Savings (intent 261206, U6) ---------------------------------------------------------------

/** A refusal of Savings as the repository raises it, translated (savings-errors.ts). */
function savingsRefusal(code: string, message = "", constraint?: string): SavingsRefusedError {
  const error = Object.assign(new Error(message), {
    code,
    ...(constraint ? { constraint_name: constraint } : {}),
  });
  return new SavingsRefusedError(savingsErrorOf(error)!);
}

const MAX_SAVINGS = 9_999_999_999;

/**
 * Intent 261206, U6 (NFR8.12): the Savings repository over the store, with the rules of the
 * migration: only the person's own rows (RLS); the checks of the name, the value and the archive;
 * the unique name among the boxes not archived (23505); the limit of 100 boxes, archived counted
 * (23514); the three restricted functions with the same order (box, key, rules) and codes, which
 * mark app.balance_dirty_log from the movement's month (BR2.2); and the deletion of the account,
 * only with its mark (42501 otherwise). Refusals come translated, as savingsRefusalsTranslated
 * does; the reaction's refusal is not (it is not translated in the database path either).
 */
export function inMemorySavings(
  store: InMemoryStore,
  personId: string,
  options: { accountDeleting?: () => boolean } = {},
): SavingsRepository {
  const tick = () => (store.clock += 1);
  const ownBox = (boxId: string) =>
    store.savingsBoxes.find((b) => b.boxId === boxId && b.personId === personId);
  const toBox = (b: StoredSavingsBox) => ({
    boxId: b.boxId,
    name: b.name,
    currentValueCents: b.currentValueCents,
    archived: b.archivedAt !== null,
  });
  const lower = (name: string) => name.toLowerCase();

  /** The checks and the unique index of app.savings_box, as the database raises them. */
  function checkRow(row: StoredSavingsBox): void {
    if (row.name !== row.name.trim() || row.name.length < 1 || [...row.name].length > 40) {
      throw savingsRefusal("23514", "check", "savings_box_name_chk");
    }
    if (
      !Number.isSafeInteger(row.currentValueCents) ||
      row.currentValueCents < 0 ||
      row.currentValueCents > MAX_SAVINGS
    ) {
      throw savingsRefusal("23514", "check", "savings_box_value_chk");
    }
    if (row.archivedAt !== null && row.currentValueCents !== 0) {
      throw savingsRefusal("23514", "check", "savings_box_archive_chk");
    }
    const taken = store.savingsBoxes.some(
      (b) =>
        b !== row &&
        b.boxId !== row.boxId &&
        b.personId === row.personId &&
        b.archivedAt === null &&
        row.archivedAt === null &&
        lower(b.name) === lower(row.name),
    );
    if (taken) throw savingsRefusal("23505", "unique", "savings_box_name_uidx");
  }

  /** app.savings_invest and app.savings_redeem: the box, the key, the rules, the mark. */
  function move(
    kind: "invest" | "redeem",
    boxId: string,
    input: { amountCents: number; occurredOn: string; idempotencyKey: string },
  ): string {
    const box = ownBox(boxId);
    if (!box) throw savingsRefusal("P0002", `savings_${kind}: no such box`);
    const existing = store.savingsMovements.find(
      (m) => m.personId === personId && m.idempotencyKey === input.idempotencyKey,
    );
    if (existing) {
      if (
        existing.boxId !== boxId ||
        existing.kind !== kind ||
        existing.amountCents !== input.amountCents ||
        existing.occurredOn !== input.occurredOn
      ) {
        throw savingsRefusal("22023", "idempotency.mismatch");
      }
      return existing.movementId;
    }
    if (box.archivedAt !== null) throw savingsRefusal("23514", "box.archived");
    const wealth = store.startingWealth.find((w) => w.personId === personId);
    if (!wealth) throw savingsRefusal("P0002", `savings_${kind}: no starting wealth`);
    if (input.occurredOn < `${wealth.startMonth}-01` || input.occurredOn > todayIn(store)) {
      throw savingsRefusal("22023", "date.outOfRange");
    }
    if (
      !Number.isSafeInteger(input.amountCents) ||
      input.amountCents < 1 ||
      input.amountCents > MAX_SAVINGS
    ) {
      throw savingsRefusal("22023", "amount.outOfRange");
    }
    if (kind === "invest" && box.currentValueCents + input.amountCents > MAX_SAVINGS) {
      throw savingsRefusal("22023", "value.aboveCeiling");
    }
    if (kind === "redeem" && input.amountCents > box.currentValueCents) {
      throw savingsRefusal("22023", "redeem.aboveValue");
    }
    const movementId = randomUUID();
    const month = input.occurredOn.slice(0, 7);
    store.savingsMovements.push({
      movementId,
      boxId,
      personId,
      kind,
      amountCents: input.amountCents,
      occurredOn: input.occurredOn,
      month,
      idempotencyKey: input.idempotencyKey,
      createdAt: tick(),
    });
    box.currentValueCents += kind === "invest" ? input.amountCents : -input.amountCents;
    invalidateBalance(store, [personId], month);
    return movementId;
  }

  return {
    async listMine() {
      return store.savingsBoxes
        .filter((b) => b.personId === personId)
        .sort(
          (a, b) =>
            (lower(a.name) < lower(b.name) ? -1 : lower(a.name) > lower(b.name) ? 1 : 0) ||
            (a.boxId < b.boxId ? -1 : a.boxId > b.boxId ? 1 : 0),
        )
        .map(toBox);
    },

    async find(boxId) {
      const box = ownBox(boxId);
      return box ? toBox(box) : null;
    },

    async insert({ name, valueCents }) {
      if (!store.profiles.some((p) => p.personId === personId)) {
        throw Object.assign(new Error("foreign key"), { code: "23503" });
      }
      const row: StoredSavingsBox = {
        boxId: randomUUID(),
        personId,
        name,
        currentValueCents: valueCents,
        archivedAt: null,
        createdAt: tick(),
      };
      checkRow(row);
      // app.savings_box_limit_guard: archived boxes count too.
      if (store.savingsBoxes.filter((b) => b.personId === personId).length >= 100) {
        throw savingsRefusal("23514", "savings_box.limit");
      }
      store.savingsBoxes.push(row);
      return toBox(row);
    },

    async update(boxId, values, when) {
      const box = ownBox(boxId);
      if (!box || (when === "active") !== (box.archivedAt === null)) return null;
      const next: StoredSavingsBox = {
        ...box,
        ...(values.name !== undefined ? { name: values.name } : {}),
        ...(values.currentValueCents !== undefined
          ? { currentValueCents: values.currentValueCents }
          : {}),
        ...(values.archivedAt !== undefined ? { archivedAt: values.archivedAt } : {}),
      };
      checkRow(next);
      Object.assign(box, next);
      return toBox(box);
    },

    async invest(boxId, input) {
      return move("invest", boxId, input);
    },

    async redeem(boxId, input) {
      return move("redeem", boxId, input);
    },

    // Stands for app.delete_savings_movement (BR1.10).
    async deleteMovement(movementId) {
      const movement = store.savingsMovements.find(
        (m) => m.movementId === movementId && m.personId === personId,
      );
      if (!movement) throw savingsRefusal("P0002", "delete_savings_movement: no such movement");
      const box = ownBox(movement.boxId);
      if (!box) throw savingsRefusal("P0002", "delete_savings_movement: no such movement");
      if (box.archivedAt !== null) throw savingsRefusal("23514", "box.archived");
      const value =
        movement.kind === "invest"
          ? box.currentValueCents - movement.amountCents
          : box.currentValueCents + movement.amountCents;
      if (value < 0) throw savingsRefusal("23514", "movement.wouldGoNegative");
      if (value > MAX_SAVINGS) throw savingsRefusal("22023", "value.aboveCeiling");
      store.savingsMovements = store.savingsMovements.filter((m) => m !== movement);
      box.currentValueCents = value;
      invalidateBalance(store, [personId], movement.month);
    },

    async listMovements(boxId, after, limit) {
      return store.savingsMovements
        .filter((m) => m.boxId === boxId && m.personId === personId)
        .filter(
          (m) =>
            after === null ||
            m.occurredOn < after.occurredOn ||
            (m.occurredOn === after.occurredOn && m.movementId < after.movementId),
        )
        .sort((a, b) =>
          a.occurredOn !== b.occurredOn
            ? a.occurredOn < b.occurredOn
              ? 1
              : -1
            : a.movementId < b.movementId
              ? 1
              : -1,
        )
        .slice(0, limit)
        .map((m) => ({
          movementId: m.movementId,
          kind: m.kind,
          amountCents: m.amountCents,
          occurredOn: m.occurredOn,
        }));
    },

    async monthlyMovements(from, to) {
      const byMonth = new Map<string, { investedCents: number; redeemedCents: number }>();
      for (const m of store.savingsMovements) {
        if (m.personId !== personId || m.month < from || m.month > to) continue;
        const sums = byMonth.get(m.month) ?? { investedCents: 0, redeemedCents: 0 };
        if (m.kind === "invest") sums.investedCents += m.amountCents;
        else sums.redeemedCents += m.amountCents;
        byMonth.set(m.month, sums);
      }
      return [...byMonth.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([month, sums]) => ({ month, ...sums }));
    },

    async boxesTotal() {
      return store.savingsBoxes
        .filter((b) => b.personId === personId)
        .reduce((sum, b) => sum + b.currentValueCents, 0);
    },

    // Stands for app.delete_my_savings_on_account_deletion: the movements, then the boxes.
    async onAccountDeleted() {
      if (!options.accountDeleting?.()) throw refused();
      store.savingsMovements = store.savingsMovements.filter((m) => m.personId !== personId);
      store.savingsBoxes = store.savingsBoxes.filter((b) => b.personId !== personId);
    },

    async callerPersonId() {
      return personId;
    },
  };
}

// --- Benefits (intent 261206, U7) ------------------------------------------------------------

/** A refusal of Benefits as the repository raises it (benefit-errors.ts). */
function benefitRefusal(code: string, message = "", constraint?: string): BenefitRefusedError {
  const error = Object.assign(new Error(message), {
    code,
    ...(constraint ? { constraint_name: constraint } : {}),
  });
  return new BenefitRefusedError(benefitErrorOf(error)!);
}

const MAX_RECHARGE = 9_999_999_999;

/** Stands for app.my_benefit_usage (BR1.7): her benefit only; the organizers she left as one row. */
export function benefitUsageOf(
  store: InMemoryStore,
  personId: string,
  benefitId: string,
  month: string,
): BenefitUsageRowV1[] {
  if (!MONTH_TEXT.test(month)) throw benefitRefusal("22023", "my_benefit_usage: invalid month");
  const mine = store.benefits.find((b) => b.benefitId === benefitId && b.personId === personId);
  if (!mine) return [];
  const active = (organizerId: string) =>
    store.memberships.some(
      (m) => m.organizerId === organizerId && m.personId === personId && m.status === "active",
    );
  const groups = new Map<string, BenefitUsageRowV1>();
  for (const t of store.transactions) {
    if (markIdOf(t.paidWithBenefit) !== benefitId || t.kind !== "expense") continue;
    if (t.occurredOn.slice(0, 7) !== month) continue;
    const left = !active(t.organizerId);
    const organizerId = left ? null : t.organizerId;
    const categoryId = left ? null : t.categoryId;
    const key = `${organizerId}|${categoryId}`;
    const row = groups.get(key) ?? { organizerId, categoryId, totalCents: 0, count: 0 };
    row.totalCents += t.amountCents;
    row.count += 1;
    groups.set(key, row);
  }
  const text = (value: string | null) => value ?? "￿";
  return [...groups.values()].sort(
    (a, b) =>
      b.totalCents - a.totalCents ||
      text(a.organizerId).localeCompare(text(b.organizerId)) ||
      text(a.categoryId).localeCompare(text(b.categoryId)),
  );
}

/** Stands for app.my_benefit_balances (BR1.2): recharges and expenses up to today. */
export function benefitBalanceOf(store: InMemoryStore, benefitId: string): number {
  const today = todayIn(store);
  const recharged = store.benefitRecharges
    .filter((r) => r.benefitId === benefitId && r.rechargedOn <= today)
    .reduce((sum, r) => sum + r.amountCents, 0);
  const spent = store.transactions
    .filter(
      (t) =>
        markIdOf(t.paidWithBenefit) === benefitId && t.kind === "expense" && t.occurredOn <= today,
    )
    .reduce((sum, t) => sum + t.amountCents, 0);
  return recharged - spent;
}

/**
 * Intent 261206, U7: the BenefitRepository over the store, standing for Row Level Security (only
 * her rows), the checks and the unique indexes, the recharge trigger and the restricted functions.
 */
export function inMemoryBenefits(
  store: InMemoryStore,
  personId: string,
  options: { accountDeleting?: () => boolean } = {},
): BenefitRepository {
  const tick = () => (store.clock += 1);
  const own = (benefitId: string) =>
    store.benefits.find((b) => b.benefitId === benefitId && b.personId === personId);
  const toBenefit = (b: StoredBenefit): BenefitV1 => ({
    benefitId: b.benefitId,
    kind: b.kind,
    name: b.name,
    archived: b.archived,
    balanceCents: benefitBalanceOf(store, b.benefitId),
  });
  const kindTaken = (kind: BenefitKindV1, except: string | null) =>
    store.benefits.some(
      (b) => b.personId === personId && b.kind === kind && !b.archived && b.benefitId !== except,
    );
  const checkName = (name: string) => {
    if (name !== name.trim() || name.length < 1 || [...name].length > 40) {
      throw benefitRefusal("23514", "check", "benefit_name_chk");
    }
  };

  return {
    async listMine() {
      return store.benefits
        .filter((b) => b.personId === personId)
        .sort(
          (a, b) =>
            Number(a.archived) - Number(b.archived) ||
            b.kind.localeCompare(a.kind) ||
            a.createdAt - b.createdAt,
        )
        .map(toBenefit);
    },

    async find(benefitId) {
      const found = own(benefitId);
      return found ? toBenefit(found) : null;
    },

    async insert(kind, name) {
      if (kind !== "vr" && kind !== "va") {
        throw benefitRefusal("23514", "check", "benefit_kind_chk");
      }
      checkName(name);
      if (kindTaken(kind, null)) {
        throw benefitRefusal("23505", "unique", "benefit_active_kind_uidx");
      }
      const row: StoredBenefit = {
        benefitId: randomUUID(),
        personId,
        kind,
        name,
        archived: false,
        createdAt: tick(),
      };
      store.benefits.push(row);
      return toBenefit(row);
    },

    async rename(benefitId, name) {
      const found = own(benefitId);
      if (!found) return false;
      checkName(name);
      found.name = name;
      return true;
    },

    // Stands for app.archive_benefit: her series paid with it lose the mark in the same command.
    async archive(benefitId) {
      const found = own(benefitId);
      if (!found) throw benefitRefusal("P0002", "archive_benefit: no such benefit");
      if (found.archived) return;
      for (const s of store.series) {
        const author = store.memberships.find((m) => m.id === s.authorMembershipId);
        if (s.paidWithBenefitId === benefitId && author?.personId === personId) {
          s.paidWithBenefitId = null;
        }
      }
      found.archived = true;
    },

    // Stands for app.restore_benefit.
    async restore(benefitId) {
      const found = own(benefitId);
      if (!found) throw benefitRefusal("P0002", "restore_benefit: no such benefit");
      if (!found.archived) return;
      if (kindTaken(found.kind, found.benefitId)) {
        throw benefitRefusal("23505", "benefit.kindTaken", "benefit_active_kind_uidx");
      }
      found.archived = false;
    },

    // Stands for the INSERT, benefit_recharge_guard, the checks and the reread of the key (F2).
    async recharge(benefitId, input) {
      const first = store.benefitRecharges.find(
        (r) => r.personId === personId && r.idempotencyKey === input.idempotencyKey,
      );
      if (first) {
        if (
          first.benefitId === benefitId &&
          first.amountCents === input.amountCents &&
          first.rechargedOn === input.rechargedOn
        ) {
          return first.rechargeId;
        }
        throw new BenefitRefusedError({
          code: "VALIDATION",
          reason: "idempotency.mismatch",
          fields: [{ field: "idempotencyKey", reason: "idempotency.mismatch" }],
        });
      }
      const found = own(benefitId);
      if (!found) throw benefitRefusal("23514", "benefit.notFound");
      if (found.archived) throw benefitRefusal("23514", "benefit.archived");
      if (input.rechargedOn > todayIn(store)) throw benefitRefusal("22023", "date.future");
      if (
        !Number.isSafeInteger(input.amountCents) ||
        input.amountCents < 1 ||
        input.amountCents > MAX_RECHARGE
      ) {
        throw benefitRefusal("23514", "check", "benefit_recharge_amount_chk");
      }
      const row: StoredBenefitRecharge = {
        rechargeId: randomUUID(),
        benefitId,
        personId,
        amountCents: input.amountCents,
        rechargedOn: input.rechargedOn,
        idempotencyKey: input.idempotencyKey,
        createdAt: tick(),
      };
      store.benefitRecharges.push(row);
      return row.rechargeId;
    },

    async listRecharges(benefitId, after, limit) {
      return store.benefitRecharges
        .filter((r) => r.benefitId === benefitId && r.personId === personId)
        .sort(
          (a, b) =>
            b.rechargedOn.localeCompare(a.rechargedOn) || b.rechargeId.localeCompare(a.rechargeId),
        )
        .filter(
          (r) =>
            after === null ||
            r.rechargedOn < after.rechargedOn ||
            (r.rechargedOn === after.rechargedOn && r.rechargeId < after.rechargeId),
        )
        .slice(0, limit)
        .map((r) => ({
          rechargeId: r.rechargeId,
          amountCents: r.amountCents,
          rechargedOn: r.rechargedOn,
        }));
    },

    async deleteRecharge(rechargeId) {
      const found = store.benefitRecharges.find(
        (r) => r.rechargeId === rechargeId && r.personId === personId,
      );
      if (!found) return false;
      store.benefitRecharges = store.benefitRecharges.filter((r) => r !== found);
      return true;
    },

    async usage(benefitId, month) {
      return benefitUsageOf(store, personId, benefitId, month);
    },

    async isMyActive(benefitId) {
      return own(benefitId)?.archived === false;
    },

    // Stands for app.delete_my_benefits_on_account_deletion: the recharges, then the benefits;
    // the marks of the Ledger become null (`on delete set null`).
    async onAccountDeleted() {
      if (!options.accountDeleting?.()) throw refused();
      const gone = new Set(
        store.benefits.filter((b) => b.personId === personId).map((b) => b.benefitId),
      );
      for (const t of store.transactions) {
        if (gone.has(markIdOf(t.paidWithBenefit) ?? "")) t.paidWithBenefit = null;
      }
      for (const s of store.series) {
        if (gone.has(s.paidWithBenefitId ?? "")) s.paidWithBenefitId = null;
      }
      store.benefitRecharges = store.benefitRecharges.filter((r) => r.personId !== personId);
      store.benefits = store.benefits.filter((b) => b.personId !== personId);
    },

    async callerPersonId() {
      return personId;
    },
  };
}

// --- AdminInsights (intent 261213-pre-release-admin) ------------------------------------------

/** `date` ("YYYY-MM-DD") moved by `days` (negative goes back). */
function shiftCivilDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** PostgreSQL's percentile_cont(0.95), rounded to the millisecond; null without samples. */
function p95Of(samples: number[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const position = 0.95 * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower]!;
  const high = sorted[upper]!;
  return Math.round(low + (position - lower) * (high - low));
}

/** The routes of the record action (scripts/check-daily-indicators.mjs). */
const RECORD_ROUTES = new Set(["action:recordTransaction", "transaction.record"]);

/**
 * Intent 261213: the AdminInsightsRepository over the store, standing for app.admin_overview and
 * app.admin_series: null for anyone outside `store.admins` (the 42501 the repository translates),
 * InvalidSeriesDaysError for a window other than 30 or 90 days, and the counts computed with the
 * definitions of the migration (registered entries exclude the recurring occurrences and the
 * installments; each profile stands for a row of auth.users).
 */
export function inMemoryAdminInsights(
  store: InMemoryStore,
  personId: string,
): AdminInsightsRepository {
  const isAdmin = () => store.admins.includes(personId);
  const dayOf = (instant: Date | string) =>
    civilDateInSaoPaulo(typeof instant === "string" ? new Date(instant) : instant);
  const personOfMembership = (membershipId: string) =>
    store.memberships.find((m) => m.id === membershipId)?.personId ?? null;
  const registered = () =>
    store.transactions.filter((t) => !t.recurringSeriesId && !t.installmentPurchaseId);
  const sharedIds = () =>
    new Set(store.organizers.filter((o) => o.kind === "shared").map((o) => o.id));

  /** The days of each funnel number: one entry per counted event. */
  function events(): Record<FunnelMetricV1, string[]> {
    const shared = sharedIds();
    const firsts = new Map<string, string>();
    for (const t of registered().filter((r) => r.kind === "expense")) {
      const who = personOfMembership(t.authorMembershipId);
      if (!who) continue;
      const known = firsts.get(who);
      if (!known || t.createdAt < known) firsts.set(who, t.createdAt);
    }
    const lastRecorded = store.dailyMetrics
      .filter((d) => d.metric === "invitations_sent")
      .reduce<string | null>((last, d) => (last === null || d.day > last ? d.day : last), null);
    return {
      signups: store.profiles.map((p) => dayOf(p.createdAt)),
      activations: store.profiles.flatMap((p) => (p.activatedAt ? [dayOf(p.activatedAt)] : [])),
      acceptances_signup: store.acceptances
        .filter((a) => a.channel === "signup-form")
        .map((a) => dayOf(a.acceptedAt)),
      acceptances_before_you_start: store.acceptances
        .filter((a) => a.channel === "before-you-start")
        .map((a) => dayOf(a.acceptedAt)),
      shared_organizers: store.organizers
        .filter((o) => o.kind === "shared")
        .map((o) => dayOf(o.createdAt ?? store.now())),
      invitations_sent: [
        ...store.dailyMetrics
          .filter((d) => d.metric === "invitations_sent")
          .flatMap((d) => Array<string>(d.value).fill(d.day)),
        ...store.inviteCounts
          .filter((c) => lastRecorded === null || c.utcDay > lastRecorded)
          .flatMap((c) => Array<string>(c.count).fill(c.utcDay)),
      ],
      invitations_accepted: store.memberships
        .filter((m) => m.role === "member" && shared.has(m.organizerId))
        .map((m) => dayOf(m.joinedAt)),
      first_expenses: [...firsts.values()].map(dayOf),
    };
  }

  return {
    async overview(): Promise<AdminOverviewV1 | null> {
      if (!isAdmin()) return null;
      const now = store.now();
      const yesterday = shiftCivilDate(dayOf(now), -1);
      const all = events();
      const funnel = Object.fromEntries(
        FUNNEL_METRICS_V1.map((metric) => [
          metric,
          {
            total: all[metric].length,
            yesterday: all[metric].filter((d) => d === yesterday).length,
          },
        ]),
      ) as AdminOverviewV1["funnel"];
      const activeSince = (days: number) => {
        const since = now.getTime() - days * 86_400_000;
        return new Set(
          registered()
            .filter((t) => new Date(t.createdAt).getTime() >= since)
            .map((t) => personOfMembership(t.authorMembershipId))
            .filter((who): who is string => who !== null),
        ).size;
      };
      const requests = store.requestMetrics.filter((r) => r.day === yesterday);
      const records = requests.filter((r) => RECORD_ROUTES.has(r.route));
      const lastJobs = new Map<string, JobRunV1>();
      for (const run of store.jobRuns) {
        const known = lastJobs.get(run.job);
        if (!known || run.ranAt >= known.ranAt) lastJobs.set(run.job, run);
      }
      return {
        computedAt: now,
        yesterday,
        funnel,
        usage: {
          active7d: activeSince(7),
          active30d: activeSince(30),
          expensesYesterday: registered().filter(
            (t) => t.kind === "expense" && dayOf(t.createdAt) === yesterday,
          ).length,
          peopleWithCard: new Set(store.cards.filter((c) => !c.archivedAt).map((c) => c.personId))
            .size,
          peopleWithSavingsBox: new Set(
            store.savingsBoxes.filter((s) => !s.archivedAt).map((s) => s.personId),
          ).size,
          peopleWithBenefit: new Set(
            store.benefits.filter((b) => !b.archived).map((b) => b.personId),
          ).size,
        },
        health: {
          requests: requests.length,
          unexpected: requests.filter((r) => r.outcome === "unexpected").length,
          records: records.length,
          recordP95Ms: p95Of(records.map((r) => r.durationMs)),
          jobs: [...lastJobs.values()]
            .sort((a, b) => a.job.localeCompare(b.job))
            .map((run) => ({ ...run })),
        },
      };
    },

    async series(days) {
      if (!isSeriesDays(days)) throw new InvalidSeriesDaysError();
      if (!isAdmin()) return null;
      const to = shiftCivilDate(dayOf(store.now()), -1);
      const from = shiftCivilDate(to, -(days - 1));
      const rows = store.dailyMetrics
        .filter((d) => d.day >= from && d.day <= to)
        .sort((a, b) => a.day.localeCompare(b.day) || a.metric.localeCompare(b.metric))
        .map(({ day, metric, value }) => ({ day, metric, value }));
      const lastRecordedAt = store.dailyMetrics.reduce<Date | null>(
        (last, d) => (last === null || d.recordedAt > last ? d.recordedAt : last),
        null,
      );
      return { from, to, rows, lastRecordedAt };
    },
  };
}
