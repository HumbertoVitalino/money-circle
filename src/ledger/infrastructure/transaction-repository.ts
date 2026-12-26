// Ledger infrastructure: Transaction repository over `app.transaction`, inside the person's
// transaction (RLS: active members read, change and delete; the author of a direct insert is the
// caller's own active membership). U4 adds the description, the date and the kind, the reads by
// id, the changes, the sums and the export, and the marks "recorrente" and "n/N" (BR14.8). U5
// adds the first and last month of the export and the totals per organizer (BR19.7, BR19.8). U6
// adds the month's sum of split expenses (BR20.7, BR20.8).
// Intent 261206, U3: "de quem é" replaces the split mark. Each row is written with `ownership`
// and the named membership, never with the confirmation, which the database decides (BR3.6), and
// read with the five columns and whether the named membership has ended (BR6.3). New: the change
// of owner, the answer through app.answer_expense_confirmation, the two lists of NFR1.22, the
// share inputs of BR7.4 and the refusal at the exit (BR6.1). The totals leave out pending and
// refused (BR7.2) and the split sum counts only "split" (BR7.1). The writes that the database may
// refuse run in a savepoint and their SQLSTATE is translated (NFR7.14, ledger-errors.ts).
// Intent 261206, U5: the card on a purchase without installments (`card_id`, checked and
// completed by app.transaction_card_guard, NFR2.34), the month readers by `counting_month` (BR3.4;
// Q1, NFR1.51) with the order inside the month by date, and the export with the card's name
// (NFR2.37).
// Intent 261206, U7 (contract 14; BR2.1, BR2.5; NFR2.50, NFR3.54): the "Pago com" of an expense,
// `paid_with_benefit_id`, written only when given (the trigger zz_paid_with_benefit_guard decides),
// and read masked: the benefit is looked up by primary key under the RLS of app.benefit after the
// rows, like the "n/N" count and the owner's status, so the month list stays a query of the
// transaction table alone (NFR1.14, NFR1.66). The author reads her benefit and its kind; any other
// member reads only "other" (NFR2.50).
import { and, asc, count, eq, gte, inArray, lt, type SQL, sql } from "drizzle-orm";
import type {
  ConfirmationAnswer,
  ConfirmationStatus,
  Ownership,
  OwnershipChoice,
} from "@/ledger/domain/ownership-kinds";
import type { BenefitKindV1 } from "@/benefits/contracts/benefits-port.v1";
import type { BenefitUsageV2, PaidWithBenefitV2 } from "@/ledger/contracts/ledger-port.v2";
import type { PersonTx } from "@/platform/db/person-transaction";
import { benefit, card, installmentPurchase, membership, transaction } from "@/platform/db/schema";
import { centsFromDb } from "@/shared-kernel/money";
import { monthBounds } from "@/shared-kernel/month-ref";
import { refusalsTranslated } from "./ledger-errors";

/** Intent 261206, U1 (BR4.1): organizers hold only expenses; the column stays for the category key. */
export type TransactionKind = "expense";

export interface TransactionRecord {
  transactionId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  occurredOn: string; // YYYY-MM-DD
  description: string | null;
  authorMembershipId: string;
  /** Empty only in the occurrences and installments the database writes (BR14.7). */
  idempotencyKey: string | null;
  createdAt: string; // timestamptz as text, microseconds kept
  /** U4: the series of an occurrence and its month (BR15.1). */
  recurringSeriesId: string | null;
  occurrenceMonth: string | null;
  /** U4: the purchase of an installment, its number and the purchase's count ("n/N"). */
  installmentPurchaseId: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
  /** U3 (entities.md, Ownership): all null in Pessoal. */
  ownership: Ownership | null;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  confirmationAnsweredAt: string | null;
  confirmationRevision: number;
  /** U3 (BR6.3): the named membership has ended. */
  ownerEnded: boolean;
  /**
   * Intent 261206, U5 (contract 12; BR3.3): the card of the purchase and its invoice month, also
   * on a purchase without installments; both null without a card. Written by the card trigger.
   */
  cardId: string | null;
  invoiceMonth: string | null;
  /**
   * Intent 261206, U7 (contract 14, NFR2.50): the "Pago com", masked for the reader: her own
   * benefit with its kind, "other" for a benefit of another person, null without a benefit.
   */
  paidWithBenefit: PaidWithBenefitV2;
}

/** U5 (NFR2.37): an exported row, with the card's name when the exporter reads the card. */
export type ExportTransactionRecord = TransactionRecord & { cardName: string | null };

export interface NewTransaction {
  transactionId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  authorMembershipId: string;
  idempotencyKey: string;
  /** U4 (BR14.3). */
  description?: string | null;
  /** U4: the first occurrence of a new series (BR15.1). */
  recurringSeriesId?: string | null;
  occurrenceMonth?: string | null;
  /** U3 (BR1.1): null in Pessoal. */
  ownership?: OwnershipChoice | null;
  /**
   * Intent 261206, U5 (BR3.1): a purchase without installments on a card the caller uses; the
   * trigger checks it and writes the closing day and the invoice month (NFR2.34).
   */
  cardId?: string | null;
  /** Intent 261206, U7 (BR2.1): a benefit of the author, checked by the trigger (NFR2.46). */
  paidWithBenefitId?: string | null;
}

/** The fields any active member may change (BR14.5, security-design.md). */
export interface TransactionChanges {
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  description: string | null;
  /** U3: changed only when given. */
  ownership?: OwnershipChoice;
  /**
   * Intent 261206, U5 (F9): changed only when given; null takes the card out. Another card must
   * be one the caller uses (NFR2.34 (4)); a new date recomputes the invoice month (5).
   */
  cardId?: string | null;
  /**
   * Intent 261206, U7 (BR2.1, NFR3.54): changed only when given; null takes the mark out. Only the
   * author changes it (NFR2.46).
   */
  paidWithBenefitId?: string | null;
}

/** U3 (contract 12): the row a confirmation answers. */
export type AnswerKind = "transaction" | "series" | "purchase";

/** U3 (BR7.4, contract 2 ShareInputV2): never a description nor another member's data. */
export interface ShareInputRow {
  organizerId: string;
  organizerKind: "personal" | "shared";
  month: string;
  /** Intent 261206, U4: null only on the rows of an organizer the caller left (BR3.3). */
  categoryId: string | null;
  amountCents: number;
  rule: "full" | "split" | "zero";
  /** U4: a month of an organizer the caller left, up to the exit month (BR3.3). */
  leftOrganizer: boolean;
}

/** U4 (NFR3.24): a sum read from the database outside the safe integer range. */
export class ShareSumOverflowError extends Error {
  override readonly name = "ShareSumOverflowError";
  constructor() {
    super("app.my_share_inputs answered a sum outside the safe integer range");
  }
}

/** U3 (NFR1.22): the most a list of pending or refused expenses holds. */
export const PENDING_LIST_LIMIT = 100;

/** Position after which the next page starts (the last row of the previous page). */
export interface ListPosition {
  occurredOn: string;
  createdAt: string;
  transactionId: string;
}

export interface PeriodInput {
  organizerId: string;
  fromDate: string;
  toDate: string;
}

/** Intent 261206, U1: the totals are expenses only (contract 2, MonthTotalsV2). */
export interface KindTotals {
  expenseCents: number;
}

export interface TransactionRepository {
  /**
   * INSERT … ON CONFLICT (author_membership_id, idempotency_key) DO NOTHING RETURNING.
   * Returns the new row, or null when the key was already used; the transaction stays valid.
   */
  insertIdempotent(input: NewTransaction): Promise<TransactionRecord | null>;
  findByIdempotencyKey(
    authorMembershipId: string,
    idempotencyKey: string,
  ): Promise<TransactionRecord | null>;
  /** U4. The row, or null when it does not exist or the caller is not an active member. */
  findById(transactionId: string): Promise<TransactionRecord | null>;
  /** U4. Changes the fields of BR14.5; null when no row was visible to change. */
  update(transactionId: string, changes: TransactionChanges): Promise<TransactionRecord | null>;
  /** U4. True when a visible row was deleted. */
  delete(transactionId: string): Promise<boolean>;
  /**
   * U3 (BR1.1 to BR1.6, BR4.1): changes only "de quem é"; null when no row was visible to change.
   * Raises LedgerRefusedError when the database refuses the named membership.
   */
  setOwnership(transactionId: string, choice: OwnershipChoice): Promise<TransactionRecord | null>;
  /**
   * U3 (BR2.3, BR2.4, BR5.2): app.answer_expense_confirmation; answers how many rows changed.
   * Raises LedgerRefusedError (NOT_FOUND, VALIDATION or CONFLICT).
   */
  answer(
    kind: AnswerKind,
    id: string,
    answer: ConfirmationAnswer,
    revision: number,
  ): Promise<number>;
  /**
   * U3 (BR7.5, NFR1.22): the expenses that wait for the caller in the organizers where she is
   * active, one per series or purchase, most recent first, at most 100.
   */
  listMyPending(): Promise<TransactionRecord[]>;
  /** U3 (BR7.5, NFR1.22): the refused expenses the caller launched, the same way. */
  listMyRefused(): Promise<TransactionRecord[]>;
  /**
   * U3 (BR7.4): the caller's share inputs, by month. Intent 261206, U4 (NFR2.23, NFR2.24): read
   * through app.my_share_inputs for the months [fromMonth, toMonth], with the organizers she
   * left up to the exit month.
   */
  shareInputs(fromMonth: string, toMonth: string): Promise<ShareInputRow[]>;
  /**
   * U4 (BR5.4; NFR2.28): the expenses in [fromDate, toDate) of every organizer where the caller
   * is active, under RLS, most recent first, with the marks.
   */
  listMyMonthExpenses(fromDate: string, toDate: string): Promise<TransactionRecord[]>;
  /** U3 (BR6.1): app.refuse_pending_on_exit, in the transaction of the exit. */
  refusePendingOnExit(membershipId: string): Promise<number>;
  /**
   * U6 (BR20.8, FR8.5): the sum of the "split" expenses of the period (U3, BR7.1), through
   * transaction_organizer_list_idx.
   */
  sumSplitExpenses(input: PeriodInput): Promise<number>;
  /**
   * Transactions with occurredOn in [fromDate, toDate), most recent first
   * (occurred_on desc, created_at desc, id desc), after `position`, at most `limit` rows.
   */
  listBetween(input: {
    organizerId: string;
    fromDate: string;
    toDate: string;
    position: ListPosition | null;
    limit: number;
  }): Promise<TransactionRecord[]>;
  /**
   * How many expenses each category has in the organizer, counting only those authored by the
   * given membership, over the whole history (BR7.2).
   */
  countByCategory(input: {
    organizerId: string;
    authorMembershipId: string;
  }): Promise<{ categoryId: string; uses: number }[]>;
  /** U3. How many transactions the organizer has, for the delete confirmation (BR12.1). */
  countOrganizerTransactions(organizerId: string): Promise<number>;
  /** U4. The expense sum of the period (BR14.9, NFR1.15); only expenses since intent 261206. */
  sumByKind(input: PeriodInput): Promise<KindTotals>;
  /** U4. Expense sums per category of the period, archived categories included (BR14.9). */
  sumExpensesByCategory(input: PeriodInput): Promise<{ categoryId: string; totalCents: number }[]>;
  /** U4. Expense sums per month of the period; months without rows are left out. */
  sumByMonth(input: PeriodInput): Promise<({ month: string } & KindTotals)[]>;
  /** U4. Every transaction of the organizers in the period, oldest first, with the marks. */
  listForExport(input: {
    organizerIds: string[];
    fromDate: string;
    toDate: string;
  }): Promise<ExportTransactionRecord[]>;
  /**
   * U5. The oldest and the newest occurredOn of the organizers' transactions, or null when they
   * have none (BR19.8, NFR10.12): one index probe at each end of each organizer.
   */
  findMonthRange(organizerIds: string[]): Promise<DateRange | null>;
  /**
   * U5. Expense sums of each organizer with transactions in [fromDate, toDate), in one
   * grouped query (BR19.7, NFR10.13); organizers without rows are left out.
   */
  sumByOrganizer(
    organizerIds: string[],
    fromDate: string,
    toDate: string,
  ): Promise<({ organizerId: string; outsideTotalCents: number } & KindTotals)[]>;
  /**
   * Intent 261206, U7 (BR1.7, NFR2.47): the month's use of one of the caller's benefits, by
   * organizer and category, through app.my_benefit_usage; empty for a benefit not hers.
   */
  benefitUsage(benefitId: string, month: string): Promise<BenefitUsageV2[]>;
}

/** U5. The first and the last civil date with a transaction ("YYYY-MM-DD"). */
export interface DateRange {
  firstDate: string;
  lastDate: string;
}

const ownColumns = {
  transactionId: transaction.id,
  organizerId: transaction.organizerId,
  kind: transaction.kind,
  amountCents: transaction.amountCents,
  categoryId: transaction.categoryId,
  occurredOn: transaction.occurredOn,
  description: transaction.description,
  authorMembershipId: transaction.authorMembershipId,
  idempotencyKey: transaction.idempotencyKey,
  createdAt: transaction.createdAt,
  recurringSeriesId: transaction.recurringSeriesId,
  occurrenceMonth: transaction.occurrenceMonth,
  installmentPurchaseId: transaction.installmentPurchaseId,
  installmentNumber: transaction.installmentNumber,
  ownership: transaction.ownership,
  ownerMembershipId: transaction.ownerMembershipId,
  confirmationStatus: transaction.confirmationStatus,
  confirmationAnsweredAt: transaction.confirmationAnsweredAt,
  confirmationRevision: transaction.confirmationRevision,
  cardId: transaction.cardId,
  invoiceMonth: transaction.invoiceMonth,
  paidWithBenefitId: transaction.paidWithBenefitId,
};

/** The row's own columns plus the purchase's count, for the "n/N" mark (BR14.8). */
const columns = { ...ownColumns, installmentCount: installmentPurchase.installmentCount };

/**
 * U3 (BR7.2, FR4.3): what the totals count: every expense except "Só de [nome]" pending or
 * refused.
 */
const counted = sql`(${transaction.confirmationStatus} is null or ${transaction.confirmationStatus} = 'confirmed')`;

const amountSum = (kind: TransactionKind) =>
  sql<number>`coalesce(sum(${transaction.amountCents}) filter (where ${transaction.kind} = ${kind} and ${counted}), 0)`.mapWith(
    Number,
  );

function selectWithMarks(tx: PersonTx) {
  return tx
    .select(columns)
    .from(transaction)
    .leftJoin(installmentPurchase, eq(installmentPurchase.id, transaction.installmentPurchaseId));
}

type Unmasked = { paidWithBenefitId: string | null };
type OwnRow = Omit<TransactionRecord, "installmentCount" | "ownerEnded" | "paidWithBenefit"> &
  Unmasked;
type CountedRow = Omit<TransactionRecord, "ownerEnded" | "paidWithBenefit"> & Unmasked;

/**
 * The "n/N" count of the installments of a page, read by primary key after the page, so the
 * month list itself stays a query of the transaction table alone (NFR1.14).
 */
async function withInstallmentCounts(tx: PersonTx, rows: OwnRow[]): Promise<CountedRow[]> {
  const ids = [
    ...new Set(rows.map((r) => r.installmentPurchaseId).filter((id): id is string => id !== null)),
  ];
  const counts = new Map<string, number>();
  if (ids.length > 0) {
    const found = await tx
      .select({ id: installmentPurchase.id, count: installmentPurchase.installmentCount })
      .from(installmentPurchase)
      .where(inArray(installmentPurchase.id, ids));
    for (const row of found) counts.set(row.id, row.count);
  }
  return rows.map((row) => ({
    ...row,
    installmentCount: row.installmentPurchaseId
      ? (counts.get(row.installmentPurchaseId) ?? null)
      : null,
  }));
}

/**
 * U3 (BR6.3, BR7.3; NFR1.19): whether the named membership of each row has ended, read by
 * primary key after the rows, like the "n/N" count, so the month list stays a query of the
 * transaction table alone.
 */
async function withOwnerStatus<R extends CountedRow>(
  tx: PersonTx,
  rows: R[],
): Promise<(Omit<R, "paidWithBenefitId"> & TransactionRecord)[]> {
  const ids = [
    ...new Set(rows.map((r) => r.ownerMembershipId).filter((id): id is string => id !== null)),
  ];
  const ended = new Set<string>();
  if (ids.length > 0) {
    const found = await tx
      .select({ id: membership.id, status: membership.status })
      .from(membership)
      .where(inArray(membership.id, ids));
    for (const row of found) if (row.status === "ended") ended.add(row.id);
  }
  const kinds = await benefitKindsOf(
    tx,
    rows.map((r) => r.paidWithBenefitId),
  );
  return rows.map(({ paidWithBenefitId, ...row }) => ({
    ...row,
    ownerEnded: row.ownerMembershipId !== null && ended.has(row.ownerMembershipId),
    paidWithBenefit: maskedPaidWith(paidWithBenefitId, kinds),
  }));
}

/**
 * Intent 261206, U7 (NFR2.50): the kinds of the benefits the reader sees, by primary key under the
 * RLS of app.benefit, which shows only her own benefits.
 */
async function benefitKindsOf(
  tx: PersonTx,
  marks: (string | null)[],
): Promise<Map<string, BenefitKindV1>> {
  const ids = [...new Set(marks.filter((id): id is string => id !== null))];
  const kinds = new Map<string, BenefitKindV1>();
  if (ids.length === 0) return kinds;
  const found = await tx
    .select({ id: benefit.id, kind: benefit.kind })
    .from(benefit)
    .where(inArray(benefit.id, ids));
  for (const row of found) kinds.set(row.id, row.kind as BenefitKindV1);
  return kinds;
}

/** NFR2.50: her own benefit with its kind; a benefit she cannot read is "other". */
export function maskedPaidWith(
  paidWithBenefitId: string | null,
  kinds: Map<string, BenefitKindV1>,
): PaidWithBenefitV2 {
  if (paidWithBenefitId === null) return null;
  const kind = kinds.get(paidWithBenefitId);
  return kind ? { benefitId: paidWithBenefitId, kind } : "other";
}

/** U3: the columns of a write; the confirmation is never sent (BR2.6). */
function ownershipValues(choice: OwnershipChoice | null) {
  return {
    ownership: choice?.ownership ?? null,
    ownerMembershipId: choice?.ownership === "member" ? choice.ownerMembershipId : null,
  };
}

export function createTransactionRepository(tx: PersonTx): TransactionRepository {
  const repository: TransactionRepository = {
    async insertIdempotent(input) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .insert(transaction)
          .values({
            id: input.transactionId,
            organizerId: input.organizerId,
            kind: input.kind,
            amountCents: input.amountCents,
            categoryId: input.categoryId,
            occurredOn: input.occurredOn,
            description: input.description ?? null,
            authorMembershipId: input.authorMembershipId,
            idempotencyKey: input.idempotencyKey,
            recurringSeriesId: input.recurringSeriesId ?? null,
            occurrenceMonth: input.occurrenceMonth ?? null,
            ...ownershipValues(input.ownership ?? null),
            cardId: input.cardId ?? null,
            paidWithBenefitId: input.paidWithBenefitId ?? null,
            // U5 (Q1, NFR2.34 (7)): the card trigger always writes the counting month.
            countingMonth: sql`null`,
          })
          .onConflictDoNothing({
            target: [transaction.authorMembershipId, transaction.idempotencyKey],
          })
          .returning(ownColumns),
      );
      const row = rows[0];
      if (!row) return null;
      // The trigger accepted the named membership, so it is active (BR1.3); the trigger accepted
      // the benefit, so it is the author's own (NFR2.46).
      const [record] = await withOwnerStatus(tx, [{ ...row, installmentCount: null }]);
      return record ?? null;
    },

    async findByIdempotencyKey(authorMembershipId, idempotencyKey) {
      const rows = await selectWithMarks(tx)
        .where(
          and(
            eq(transaction.authorMembershipId, authorMembershipId),
            eq(transaction.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      return (await withOwnerStatus(tx, rows))[0] ?? null;
    },

    async findById(transactionId) {
      const rows = await selectWithMarks(tx).where(eq(transaction.id, transactionId)).limit(1);
      return (await withOwnerStatus(tx, rows))[0] ?? null;
    },

    async update(transactionId, changes) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(transaction)
          .set({
            amountCents: changes.amountCents,
            categoryId: changes.categoryId,
            occurredOn: changes.occurredOn,
            description: changes.description,
            ...(changes.ownership !== undefined ? ownershipValues(changes.ownership) : {}),
            ...(changes.cardId !== undefined ? { cardId: changes.cardId } : {}),
            ...(changes.paidWithBenefitId !== undefined
              ? { paidWithBenefitId: changes.paidWithBenefitId }
              : {}),
          })
          .where(eq(transaction.id, transactionId))
          .returning({ transactionId: transaction.id }),
      );
      if (rows.length === 0) return null;
      return repository.findById(transactionId);
    },

    async setOwnership(transactionId, choice) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(transaction)
          .set(ownershipValues(choice))
          .where(eq(transaction.id, transactionId))
          .returning({ transactionId: transaction.id }),
      );
      if (rows.length === 0) return null;
      return repository.findById(transactionId);
    },

    async answer(kind, id, answer, revision) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp.execute<{ count: number }>(
          sql`select app.answer_expense_confirmation(${kind}, ${id}::uuid, ${answer}, ${revision}::integer) as count`,
        ),
      );
      return Number(rows[0]?.count ?? 0);
    },

    async listMyPending() {
      const rows = await tx.execute<RawListRow>(buildMyListQuery("pending"));
      return withOwnerStatus(tx, rows.map(fromRawListRow));
    },

    async listMyRefused() {
      const rows = await tx.execute<RawListRow>(buildMyListQuery("refused"));
      return withOwnerStatus(tx, rows.map(fromRawListRow));
    },

    async shareInputs(fromMonth, toMonth) {
      const rows = await tx.execute<{
        organizer_id: string;
        organizer_kind: "personal" | "shared";
        month: string;
        category_id: string | null;
        amount_cents: string;
        rule: ShareInputRow["rule"];
        left_organizer: boolean;
      }>(buildMyShareInputsCall(fromMonth, toMonth));
      return rows.map((row) => {
        const amount = centsFromDb(row.amount_cents);
        if (!amount.ok) throw new ShareSumOverflowError();
        return {
          organizerId: row.organizer_id,
          organizerKind: row.organizer_kind,
          month: row.month,
          categoryId: row.category_id,
          amountCents: amount.cents,
          rule: row.rule,
          leftOrganizer: row.left_organizer,
        };
      });
    },

    async listMyMonthExpenses(fromDate, toDate) {
      return withOwnerStatus(
        tx,
        await withInstallmentCounts(tx, await buildMyMonthExpensesQuery(tx, fromDate, toDate)),
      );
    },

    async refusePendingOnExit(membershipId) {
      // Not translated: any failure undoes the whole exit (NFR3.18).
      const rows = await tx.execute<{ count: number }>(
        sql`select app.refuse_pending_on_exit(${membershipId}::uuid) as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },

    async sumSplitExpenses(input) {
      const rows = await buildSplitExpensesQuery(tx, input);
      return rows[0]?.totalCents ?? 0;
    },

    async delete(transactionId) {
      const rows = await tx
        .delete(transaction)
        .where(eq(transaction.id, transactionId))
        .returning({ transactionId: transaction.id });
      return rows.length > 0;
    },

    async listBetween(input) {
      return withOwnerStatus(
        tx,
        await withInstallmentCounts(tx, await buildListBetweenQuery(tx, input)),
      );
    },

    async countByCategory(input) {
      return buildUsageQuery(tx, input);
    },

    async countOrganizerTransactions(organizerId) {
      // Answered by transaction_organizer_list_idx, whose first column is the organizer.
      const rows = await tx
        .select({ total: count() })
        .from(transaction)
        .where(eq(transaction.organizerId, organizerId));
      return rows[0]?.total ?? 0;
    },

    async sumByKind(input) {
      const rows = await buildSumByKindQuery(tx, input);
      return rows[0] ?? { expenseCents: 0 };
    },

    async sumExpensesByCategory(input) {
      return tx
        .select({
          categoryId: transaction.categoryId,
          totalCents: sql<number>`sum(${transaction.amountCents})`.mapWith(Number),
        })
        .from(transaction)
        .where(and(inPeriod(input), eq(transaction.kind, "expense"), counted))
        .groupBy(transaction.categoryId)
        .orderBy(sql`sum(${transaction.amountCents}) desc`, asc(transaction.categoryId));
    },

    async sumByMonth(input) {
      return buildSumByMonthQuery(tx, input);
    },

    async listForExport({ organizerIds, fromDate, toDate }) {
      if (organizerIds.length === 0) return [];
      // U5 (NFR2.37): the card's name through the RLS of app.card, so it comes only when the
      // exporter reads the card (the owner or the active guest); otherwise empty.
      const rows = await tx
        .select({ ...columns, cardName: card.name })
        .from(transaction)
        .leftJoin(
          installmentPurchase,
          eq(installmentPurchase.id, transaction.installmentPurchaseId),
        )
        .leftJoin(card, eq(card.id, transaction.cardId))
        .where(and(inArray(transaction.organizerId, organizerIds), countingIn(fromDate, toDate)))
        .orderBy(
          asc(transaction.organizerId),
          asc(transaction.occurredOn),
          asc(transaction.createdAt),
          asc(transaction.id),
        );
      return withOwnerStatus(tx, rows);
    },

    async benefitUsage(benefitId, month) {
      const rows = await tx.execute<{
        organizer_id: string | null;
        category_id: string | null;
        total_cents: string;
        count: number;
      }>(sql`
        select organizer_id, category_id, total_cents::text as total_cents, count
        from app.my_benefit_usage(${benefitId}::uuid, ${month})`);
      return rows.map((row) => {
        const total = centsFromDb(row.total_cents);
        if (!total.ok) throw new ShareSumOverflowError();
        return {
          organizerId: row.organizer_id,
          categoryId: row.category_id,
          totalCents: total.cents,
          count: Number(row.count),
        };
      });
    },

    async findMonthRange(organizerIds) {
      if (organizerIds.length === 0) return null;
      const rows = await tx.execute<{ first: string | null; last: string | null }>(
        buildMonthRangeQuery(organizerIds),
      );
      const row = rows[0];
      return row?.first && row.last ? { firstDate: row.first, lastDate: row.last } : null;
    },

    async sumByOrganizer(organizerIds, fromDate, toDate) {
      if (organizerIds.length === 0) return [];
      return buildSumByOrganizerQuery(tx, { organizerIds, fromDate, toDate });
    },
  };
  return repository;
}

/**
 * U5 (BR19.8, NFR10.12): the first and the last date of the organizers' transactions. Each end is
 * one index probe per organizer: the oldest date by a backward scan of
 * transaction_organizer_list_idx (`organizer_id`, `occurred_on desc nulls last`), whose order is
 * `asc nulls first`. Intent 261206, U5 (BR3.4): the last end is the newest counting month, by a
 * backward scan of transaction_counting_month_list_idx, so a card purchase that counts in the next
 * month is in the range. Exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildMonthRangeQuery(organizerIds: string[]): SQL {
  const ids = sql.join(
    organizerIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  return sql`
    select to_char(min(oldest.occurred_on), 'YYYY-MM-DD') as first,
           to_char(max(newest.occurred_on), 'YYYY-MM-DD') as last
    from unnest(array[${ids}]) as wanted(organizer_id)
    left join lateral (
      select t.occurred_on from app.transaction t
      where t.organizer_id = wanted.organizer_id
      order by t.occurred_on asc nulls first
      limit 1
    ) oldest on true
    left join lateral (
      select t.counting_month as occurred_on from app.transaction t
      where t.organizer_id = wanted.organizer_id
      order by t.counting_month desc
      limit 1
    ) newest on true`;
}

/**
 * U5 (BR19.7, NFR10.13): the totals of every organizer of the switcher in one grouped query
 * through transaction_organizer_list_idx; exported for the EXPLAIN test.
 */
export function buildSumByOrganizerQuery(
  tx: PersonTx,
  input: { organizerIds: string[]; fromDate: string; toDate: string },
) {
  return tx
    .select({
      organizerId: transaction.organizerId,
      expenseCents: amountSum("expense"),
      // Intent 261206, U4 (BR7.4; NFR1.38): what stayed out of the total, in the same query.
      outsideTotalCents:
        sql<number>`coalesce(sum(${transaction.amountCents}) filter (where ${transaction.kind} = 'expense' and ${transaction.confirmationStatus} in ('pending', 'refused')), 0)`.mapWith(
          Number,
        ),
    })
    .from(transaction)
    .where(
      and(
        inArray(transaction.organizerId, input.organizerIds),
        countingIn(input.fromDate, input.toDate),
      ),
    )
    .groupBy(transaction.organizerId);
}

/**
 * Intent 261206, U5 (BR3.4; Q1, NFR1.51): every month reader counts an expense in its counting
 * month (the invoice month of a card purchase, else the month of its date), read through
 * transaction_counting_month_list_idx. A single month, which is what the readers ask for, is an
 * equality on the month, so the order by date inside it comes from the index; a longer period is
 * a range of months. `fromDate` and `toDate` are first days of months (monthBounds).
 */
export function countingIn(fromDate: string, toDate: string): SQL | undefined {
  const single = fromDate.endsWith("-01") && monthBounds(fromDate.slice(0, 7)).toDate === toDate;
  return single
    ? eq(transaction.countingMonth, fromDate)
    : and(gte(transaction.countingMonth, fromDate), lt(transaction.countingMonth, toDate));
}

function inPeriod({ organizerId, fromDate, toDate }: PeriodInput) {
  return and(eq(transaction.organizerId, organizerId), countingIn(fromDate, toDate));
}

/**
 * The totals of a month, aggregated in the database through transaction_organizer_list_idx
 * (NFR1.15); exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildSumByKindQuery(tx: PersonTx, input: PeriodInput) {
  return tx
    .select({ expenseCents: amountSum("expense") })
    .from(transaction)
    .where(inPeriod(input));
}

/**
 * U6 (BR20.8): the sum of the split expenses of a period, through transaction_organizer_list_idx
 * (NFR10.14); exported for the EXPLAIN test.
 */
export function buildSplitExpensesQuery(tx: PersonTx, input: PeriodInput) {
  return tx
    .select({
      totalCents: sql<number>`coalesce(sum(${transaction.amountCents}), 0)`.mapWith(Number),
    })
    .from(transaction)
    .where(
      and(inPeriod(input), eq(transaction.kind, "expense"), eq(transaction.ownership, "split")),
    );
}

/** A row of the lists of NFR1.22, as the raw query answers it. */
interface RawListRow extends Record<string, unknown> {
  id: string;
  organizer_id: string;
  amount_cents: number;
  category_id: string;
  occurred_on: string;
  description: string | null;
  author_membership_id: string;
  idempotency_key: string | null;
  created_at: string;
  recurring_series_id: string | null;
  occurrence_month: string | null;
  installment_purchase_id: string | null;
  installment_number: number | null;
  installment_count: number | null;
  ownership: Ownership | null;
  owner_membership_id: string | null;
  confirmation_status: ConfirmationStatus | null;
  confirmation_answered_at: string | null;
  confirmation_revision: number;
  card_id: string | null;
  invoice_month: string | null;
  paid_with_benefit_id: string | null;
}

function fromRawListRow(row: RawListRow): CountedRow {
  return {
    transactionId: row.id,
    organizerId: row.organizer_id,
    kind: "expense",
    amountCents: Number(row.amount_cents),
    categoryId: row.category_id,
    occurredOn: row.occurred_on,
    description: row.description,
    authorMembershipId: row.author_membership_id,
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at,
    recurringSeriesId: row.recurring_series_id,
    occurrenceMonth: row.occurrence_month,
    installmentPurchaseId: row.installment_purchase_id,
    installmentNumber: row.installment_number,
    installmentCount: row.installment_count,
    ownership: row.ownership,
    ownerMembershipId: row.owner_membership_id,
    confirmationStatus: row.confirmation_status,
    confirmationAnsweredAt: row.confirmation_answered_at,
    confirmationRevision: Number(row.confirmation_revision),
    cardId: row.card_id,
    invoiceMonth: row.invoice_month,
    paidWithBenefitId: row.paid_with_benefit_id,
  };
}

/**
 * U3 (BR7.5; NFR1.22, NFR1.28): the pending expenses named for the caller's active memberships,
 * or the refused ones she launched, read through the partial indexes of NFR1.31
 * (`transaction_pending_owner_idx`, `transaction_refused_author_idx`). A series or a purchase is
 * one group (BR5.2): it shows once, by its oldest row in the situation. Most recent first, at
 * most 100. Exported for the EXPLAIN test.
 */
export function buildMyListQuery(status: "pending" | "refused"): SQL {
  const byWhom =
    status === "pending" ? sql.raw("t.owner_membership_id") : sql.raw("t.author_membership_id");
  return sql`
    select g.* from (
      select distinct on (coalesce(t.installment_purchase_id, t.recurring_series_id, t.id))
             t.id, t.organizer_id, t.amount_cents, t.category_id,
             to_char(t.occurred_on, 'YYYY-MM-DD') as occurred_on, t.description,
             t.author_membership_id, t.idempotency_key, t.created_at::text as created_at,
             t.recurring_series_id, t.occurrence_month, t.installment_purchase_id,
             t.installment_number, p.installment_count, t.ownership, t.owner_membership_id,
             t.confirmation_status, t.confirmation_answered_at::text as confirmation_answered_at,
             t.confirmation_revision, t.card_id, t.invoice_month, t.paid_with_benefit_id
      from app.transaction t
      left join app.installment_purchase p on p.id = t.installment_purchase_id
      where t.confirmation_status = ${status}
        and t.ownership = 'member'
        and ${byWhom} in (
          select m.id from app.membership m
          where m.person_id = (select auth.uid()) and m.status = 'active'
        )
      order by coalesce(t.installment_purchase_id, t.recurring_series_id, t.id),
               t.occurred_on, t.id
    ) as g
    order by g.occurred_on desc, g.id desc
    limit ${PENDING_LIST_LIMIT}`;
}

/**
 * Reference query of U3, kept for its plan test; the product reads buildMyShareInputsCall (U4).
 * U3 (BR7.4; NFR1.23, contract 2): the caller's share inputs in [fromDate, toDate), for each
 * organizer where she is active, read through transaction_organizer_list_idx. The rule is the
 * `case` of BR7.4 (equivalence test with shareRule): full in Pessoal, for her own "Só minha" and
 * for "Só de [ela]" confirmed; split for Dividida; zero otherwise. The amounts are summed by
 * organizer, month, category and rule in the database (integer cents), so 12 months of 10
 * organizers come back in a few hundred rows instead of one row per expense (NFR1.23: the
 * per-expense rows took more than 400 ms with the volume of Q1). Never a description, an author
 * nor an id. Exported for the EXPLAIN test.
 */
export function buildShareInputsQuery(fromDate: string, toDate: string): SQL {
  return sql`
    select m.organizer_id, o.kind as organizer_kind,
           to_char(t.occurred_on, 'YYYY-MM') as month, t.category_id,
           sum(t.amount_cents)::bigint as amount_cents,
           case
             when o.kind = 'personal' then 'full'
             when t.ownership = 'split' then 'split'
             when t.ownership = 'author' and t.author_membership_id = m.id then 'full'
             when t.ownership = 'member' and t.owner_membership_id = m.id
                  and t.confirmation_status = 'confirmed' then 'full'
             else 'zero'
           end as rule
    from app.membership m
    join app.organizer o on o.id = m.organizer_id
    join app.transaction t
      on t.organizer_id = m.organizer_id
     and t.occurred_on >= ${fromDate}::date
     and t.occurred_on < ${toDate}::date
    where m.person_id = (select auth.uid())
      and m.status = 'active'
      and t.kind = 'expense'
    group by m.organizer_id, o.kind, 3, t.category_id, 6
    order by m.organizer_id, 3, t.category_id, 6`;
}

/**
 * Intent 261206, U4 (NFR2.23, NFR2.24; NFR1.33): the caller's share inputs of [fromMonth, toMonth]
 * through the restricted function, one query that sums in the database over her membership
 * windows (the organizers she left included, up to the exit month, without category). Since U4
 * the product reads only this call; buildShareInputsQuery above stays as the reference of U3's
 * plan test. Exported for the plan test of U4.
 */
export function buildMyShareInputsCall(fromMonth: string, toMonth: string): SQL {
  return sql`
    select organizer_id, organizer_kind, month, category_id, amount_cents::text as amount_cents,
           rule, left_organizer
    from app.my_share_inputs(${fromMonth}, ${toMonth})`;
}

/**
 * Intent 261206, U4 (BR5.4; NFR1.38, NFR2.28): the expenses of [fromDate, toDate) of every
 * organizer where the caller is an active member, under the RLS of today, read through
 * transaction_organizer_list_idx per organizer, most recent first. The organizers she left are
 * not read here: their summary row comes from the share inputs. Exported for the EXPLAIN test.
 */
export function buildMyMonthExpensesQuery(tx: PersonTx, fromDate: string, toDate: string) {
  return tx
    .select(ownColumns)
    .from(transaction)
    .where(
      and(
        inArray(
          transaction.organizerId,
          tx
            .select({ organizerId: membership.organizerId })
            .from(membership)
            .where(
              and(
                sql`${membership.personId} = (select auth.uid())`,
                eq(membership.status, "active"),
              ),
            ),
        ),
        countingIn(fromDate, toDate),
        eq(transaction.kind, "expense"),
      ),
    )
    .orderBy(
      sql`${transaction.occurredOn} desc nulls last`,
      sql`${transaction.createdAt} desc nulls last`,
      sql`${transaction.id} desc nulls last`,
    );
}

/** The totals per month, in one grouped query (NFR1.15); exported for the EXPLAIN test. */
export function buildSumByMonthQuery(tx: PersonTx, input: PeriodInput) {
  const month = sql<string>`to_char(${transaction.countingMonth}, 'YYYY-MM')`;
  return tx
    .select({ month, expenseCents: amountSum("expense") })
    .from(transaction)
    .where(inPeriod(input))
    .groupBy(month)
    .orderBy(month);
}

/**
 * The usage count, answered by transaction_category_usage_idx alone (NFR1.5, NFR10.5);
 * exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildUsageQuery(
  tx: PersonTx,
  input: Parameters<TransactionRepository["countByCategory"]>[0],
) {
  return tx
    .select({ categoryId: transaction.categoryId, uses: count() })
    .from(transaction)
    .where(
      and(
        eq(transaction.organizerId, input.organizerId),
        eq(transaction.authorMembershipId, input.authorMembershipId),
        eq(transaction.kind, "expense"),
      ),
    )
    .groupBy(transaction.categoryId);
}

/** The month-list query; exported so the integration test can EXPLAIN the very same SQL. */
export function buildListBetweenQuery(
  tx: PersonTx,
  input: Parameters<TransactionRepository["listBetween"]>[0],
) {
  const { organizerId, fromDate, toDate, position, limit } = input;
  const after = position
    ? sql`(${transaction.occurredOn}, ${transaction.createdAt}, ${transaction.id}) < (${position.occurredOn}::date, ${position.createdAt}::timestamptz, ${position.transactionId}::uuid)`
    : undefined;
  return (
    tx
      .select(ownColumns)
      .from(transaction)
      .where(and(eq(transaction.organizerId, organizerId), countingIn(fromDate, toDate), after))
      // Same order and null placement as transaction_counting_month_list_idx after the month
      // (NFR1.4, NFR10.3; U5 NFR1.51).
      .orderBy(
        sql`${transaction.occurredOn} desc nulls last`,
        sql`${transaction.createdAt} desc nulls last`,
        sql`${transaction.id} desc nulls last`,
      )
      .limit(limit)
  );
}
