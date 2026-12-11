// Benefits infrastructure, intent 261206 U7: the person's benefits and recharges over her
// transaction (path 1), so Row Level Security decides what she reads and changes (BR4.1, NFR2.44,
// NFR2.45).
// - Benefits are inserted with only the kind and the name and renamed with only the name (column
//   privileges); archiving and restoring go through app.archive_benefit and app.restore_benefit,
//   each in a savepoint, so a refusal leaves the transaction usable (NFR2.48).
// - The balances come from app.my_benefit_balances, one grouped read for all her benefits
//   (NFR1.65); the use of a month from app.my_benefit_usage (NFR2.47).
// - A recharge is one INSERT in a savepoint; a unique_violation of the key rereads the recharge of
//   that key: the same content answers its id, another content is VALIDATION
//   `idempotency.mismatch` (F2, NFR3.51).
// - The recharges are read by keyset, (recharged_on, id) descending, one row more than the page
//   (NFR1.72, index benefit_recharge_history_idx).
// - Sums in bigint come back as text and are checked against the safe integer range (NFR3.24).
import { sql } from "drizzle-orm";
import type {
  BenefitKindV1,
  BenefitRechargeInputV1,
  BenefitRechargeV1,
  BenefitUsageRowV1,
  BenefitV1,
} from "@/benefits/contracts/benefits-port.v1";
import { sqlStateOf } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import { centsFromDb } from "@/shared-kernel/money";
import type { MonthRef } from "@/shared-kernel/month-ref";
import {
  BENEFIT_REASONS,
  BenefitRefusedError,
  RECHARGE_KEY_CONSTRAINT,
  benefitRefusalsTranslated,
  driverFields,
} from "./benefit-errors";

/** NFR3.24: a sum of Benefits outside the safe integer range; a defect, never a rounded number. */
export class BenefitSumOverflowError extends Error {
  override readonly name = "BenefitSumOverflowError";
  constructor() {
    super("A Benefits sum left the safe integer range");
  }
}

/** The position after the last recharge of a page (NFR1.72). */
export interface RechargePosition {
  rechargedOn: string;
  rechargeId: string;
}

export interface BenefitRepository {
  /** Her benefits, the archived ones too, active first, then by kind; with the balance. */
  listMine(): Promise<BenefitV1[]>;
  /** One of her benefits, or null when it is not hers or does not exist. */
  find(benefitId: string): Promise<BenefitV1 | null>;
  insert(kind: BenefitKindV1, name: string): Promise<BenefitV1>;
  /** One UPDATE of the name; false when no benefit of hers has that id. */
  rename(benefitId: string, name: string): Promise<boolean>;
  archive(benefitId: string): Promise<void>;
  restore(benefitId: string): Promise<void>;
  /** F2: idempotent by the key. */
  recharge(benefitId: string, input: BenefitRechargeInputV1): Promise<string>;
  /** Up to `limit` recharges of the benefit after `after`, newest first. */
  listRecharges(
    benefitId: string,
    after: RechargePosition | null,
    limit: number,
  ): Promise<BenefitRechargeV1[]>;
  /** False when no recharge of hers has that id. */
  deleteRecharge(rechargeId: string): Promise<boolean>;
  usage(benefitId: string, month: MonthRef): Promise<BenefitUsageRowV1[]>;
  /** One read by primary key under RLS (NFR1.68). */
  isMyActive(benefitId: string): Promise<boolean>;
  /** NFR2.49: only inside the account deletion (app.account_deleting). */
  onAccountDeleted(): Promise<void>;
  callerPersonId(): Promise<string | null>;
}

function cents(value: string | number | bigint | null): number {
  const parsed = centsFromDb(value ?? 0);
  if (!parsed.ok) throw new BenefitSumOverflowError();
  return parsed.cents;
}

interface BenefitRow extends Record<string, unknown> {
  id: string;
  kind: BenefitKindV1;
  name: string;
  archived: boolean;
  balance_cents: string | null;
}

function toBenefit(row: BenefitRow): BenefitV1 {
  return {
    benefitId: row.id,
    kind: row.kind,
    name: row.name,
    archived: row.archived,
    balanceCents: cents(row.balance_cents),
  };
}

function selectBenefits(where: ReturnType<typeof sql>) {
  return sql`
    select b.id, b.kind, b.name, b.archived_at is not null as archived,
           coalesce(bal.balance_cents, 0)::text as balance_cents
    from app.benefit b
    left join app.my_benefit_balances() bal on bal.benefit_id = b.id
    ${where}
    order by b.archived_at is not null, b.kind desc, b.created_at, b.id`;
}

export function createBenefitRepository(tx: PersonTx): BenefitRepository {
  return {
    async listMine() {
      const rows = await tx.execute<BenefitRow>(selectBenefits(sql``));
      return rows.map(toBenefit);
    },

    async find(benefitId) {
      const rows = await tx.execute<BenefitRow>(
        selectBenefits(sql`where b.id = ${benefitId}::uuid`),
      );
      const row = rows[0];
      return row ? toBenefit(row) : null;
    },

    async insert(kind, name) {
      // id and person_id are column defaults (gen_random_uuid(), auth.uid()): authenticated may
      // insert only the kind and the name (NFR2.44).
      const rows = await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute<{ id: string; kind: BenefitKindV1; name: string }>(sql`
          insert into app.benefit (kind, name) values (${kind}, ${name})
          returning id, kind, name`),
      );
      const row = rows[0];
      if (!row) throw new Error("benefit insert returned no row");
      return {
        benefitId: row.id,
        kind: row.kind,
        name: row.name,
        archived: false,
        balanceCents: 0,
      };
    },

    async rename(benefitId, name) {
      const rows = await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute<{ id: string }>(sql`
          update app.benefit set name = ${name} where id = ${benefitId}::uuid returning id`),
      );
      return rows.length > 0;
    },

    async archive(benefitId) {
      await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.archive_benefit(${benefitId}::uuid)`),
      );
    },

    async restore(benefitId) {
      await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute(sql`select app.restore_benefit(${benefitId}::uuid)`),
      );
    },

    async recharge(benefitId, input) {
      try {
        const rows = await benefitRefusalsTranslated(tx, (sp) =>
          sp.execute<{ id: string }>(sql`
            insert into app.benefit_recharge (benefit_id, amount_cents, recharged_on,
                                              idempotency_key)
            values (${benefitId}::uuid, ${input.amountCents}::bigint, ${input.rechargedOn}::date,
                    ${input.idempotencyKey})
            returning id`),
        );
        const id = rows[0]?.id;
        if (!id) throw new Error("benefit recharge insert returned no row");
        return id;
      } catch (error) {
        if (sqlStateOf(error) !== "23505") throw error;
        if (driverFields(error).constraint !== RECHARGE_KEY_CONSTRAINT) throw error;
        // F2: a repeat of the same key; the first result if the content is the same.
        const rows = await tx.execute<{
          id: string;
          benefit_id: string;
          amount_cents: string;
          recharged_on: string;
        }>(sql`
          select r.id, r.benefit_id, r.amount_cents::text as amount_cents,
                 to_char(r.recharged_on, 'YYYY-MM-DD') as recharged_on
          from app.benefit_recharge r
          where r.person_id = (select auth.uid()) and r.idempotency_key = ${input.idempotencyKey}`);
        const first = rows[0];
        if (
          first &&
          first.benefit_id === benefitId &&
          cents(first.amount_cents) === input.amountCents &&
          first.recharged_on === input.rechargedOn
        ) {
          return first.id;
        }
        throw new BenefitRefusedError({
          code: "VALIDATION",
          reason: BENEFIT_REASONS.idempotencyMismatch,
          fields: [{ field: "idempotencyKey", reason: BENEFIT_REASONS.idempotencyMismatch }],
        });
      }
    },

    async listRecharges(benefitId, after, limit) {
      const rows = await tx.execute<{ id: string; amount_cents: string; recharged_on: string }>(sql`
        select r.id, r.amount_cents::text as amount_cents,
               to_char(r.recharged_on, 'YYYY-MM-DD') as recharged_on
        from app.benefit_recharge r
        where r.benefit_id = ${benefitId}::uuid
          ${after ? sql`and (r.recharged_on, r.id) < (${after.rechargedOn}::date, ${after.rechargeId}::uuid)` : sql``}
        order by r.recharged_on desc, r.id desc
        limit ${limit}`);
      return rows.map((row) => ({
        rechargeId: row.id,
        amountCents: cents(row.amount_cents),
        rechargedOn: row.recharged_on,
      }));
    },

    async deleteRecharge(rechargeId) {
      const rows = await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute<{ id: string }>(
          sql`delete from app.benefit_recharge where id = ${rechargeId}::uuid returning id`,
        ),
      );
      return rows.length > 0;
    },

    async usage(benefitId, month) {
      const rows = await benefitRefusalsTranslated(tx, (sp) =>
        sp.execute<{
          organizer_id: string | null;
          category_id: string | null;
          total_cents: string;
          count: number;
        }>(sql`
          select organizer_id, category_id, total_cents::text as total_cents, count
          from app.my_benefit_usage(${benefitId}::uuid, ${month})`),
      );
      return rows.map((row) => ({
        organizerId: row.organizer_id,
        categoryId: row.category_id,
        totalCents: cents(row.total_cents),
        count: Number(row.count),
      }));
    },

    async isMyActive(benefitId) {
      const rows = await tx.execute<{ active: boolean }>(sql`
        select true as active from app.benefit
        where id = ${benefitId}::uuid and archived_at is null`);
      return rows.length > 0;
    },

    async onAccountDeleted() {
      await tx.execute(sql`select app.delete_my_benefits_on_account_deletion()`);
    },

    async callerPersonId() {
      const rows = await tx.execute<{ caller: string | null }>(sql`select auth.uid() as caller`);
      return rows[0]?.caller ?? null;
    },
  };
}
