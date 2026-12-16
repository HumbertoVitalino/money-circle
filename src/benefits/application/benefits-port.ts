// Benefits application: BenefitsPortV1 (contract 9 of intent 261206, U7), bound to the caller
// (BR4.1): no operation takes a person, so the benefits and recharges are always her own. The
// composition (src/app/_server/benefits-use-cases.ts) builds it over the person's transaction; the
// unit tests build it over the in-memory doubles.
// - Every input is checked before the repository: the kind, the name, the recharge (a zod schema of
//   the call, then the domain rules of BR1.3); the database checks the same rules again (NFR2.44,
//   NFR2.45).
// - Each action is one trip to the database (NFR1.67); only a refusal or an empty change reads the
//   benefit again, to tell a benefit that is not hers (NOT_FOUND) from another state.
// - A refusal of the database comes back translated (benefit-errors.ts); other errors go up.
import { z } from "zod";
import type {
  BenefitRechargePageV1,
  BenefitsPortV1,
  BenefitV1,
} from "@/benefits/contracts/benefits-port.v1";
import { BENEFIT_REASONS, validateBenefitName, validateKind } from "@/benefits/domain/benefit";
import {
  decodeRechargeCursor,
  encodeRechargeCursor,
  RECHARGE_PAGE_SIZE,
  validateIdempotencyKey,
  validateRechargeAmount,
  validateRechargeDate,
} from "@/benefits/domain/recharge";
import { BenefitRefusedError } from "@/benefits/infrastructure/benefit-errors";
import type {
  BenefitRepository,
  RechargePosition,
} from "@/benefits/infrastructure/benefit-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type CivilDate, civilDateInSaoPaulo, isMonthRef } from "@/shared-kernel/month-ref";
import { isUuid, notFound, ok, validation } from "@/shared-kernel/result";

export interface BenefitsPortDeps {
  repository: BenefitRepository;
  /** "Today" in São Paulo for BR1.3; the database checks it again with its own clock. */
  today?: () => CivilDate;
}

/** The shape of a recharge call, before its rules (F2). */
const rechargeCall = z.object({
  amountCents: z.number(),
  rechargedOn: z.string(),
  idempotencyKey: z.string(),
});

async function refusalsAsResult<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await work());
  } catch (error) {
    if (error instanceof BenefitRefusedError) return { ok: false, error: error.error };
    throw error;
  }
}

const benefitNotFound = <T>(): Result<T> => notFound(BENEFIT_REASONS.notFound);

export function createBenefitsPort(deps: BenefitsPortDeps): BenefitsPortV1 {
  const { repository } = deps;
  const today = deps.today ?? (() => civilDateInSaoPaulo(new Date()));

  /** Archive or restore: the function answers P0002 for a benefit that is not hers. */
  function stateChange(benefitId: string, archive: boolean): Promise<Result<void>> | Result<void> {
    if (!isUuid(benefitId)) return benefitNotFound();
    return refusalsAsResult(() =>
      archive ? repository.archive(benefitId) : repository.restore(benefitId),
    );
  }

  return {
    async listBenefits() {
      return ok(await repository.listMine());
    },

    async createBenefit(kind, name): Promise<Result<BenefitV1>> {
      const checkedKind = validateKind(kind);
      if (!checkedKind.ok) return checkedKind;
      const checkedName = validateBenefitName(name);
      if (!checkedName.ok) return checkedName;
      return refusalsAsResult(() => repository.insert(checkedKind.value, checkedName.value));
    },

    async renameBenefit(benefitId, name) {
      const checkedName = validateBenefitName(name);
      if (!checkedName.ok) return checkedName;
      if (!isUuid(benefitId)) return benefitNotFound();
      const renamed = await refusalsAsResult(() => repository.rename(benefitId, checkedName.value));
      if (!renamed.ok) return renamed;
      return renamed.value ? ok(undefined) : benefitNotFound();
    },

    archiveBenefit: async (benefitId) => stateChange(benefitId, true),
    restoreBenefit: async (benefitId) => stateChange(benefitId, false),

    async recharge(benefitId, input) {
      if (!isUuid(benefitId)) return benefitNotFound();
      const call = rechargeCall.safeParse(input);
      if (!call.success) return validation("recharge", BENEFIT_REASONS.invalid);
      const amount = validateRechargeAmount(call.data.amountCents);
      if (!amount.ok) return amount;
      const date = validateRechargeDate(call.data.rechargedOn, today());
      if (!date.ok) return date;
      const key = validateIdempotencyKey(call.data.idempotencyKey);
      if (!key.ok) return key;
      return refusalsAsResult(async () => ({
        rechargeId: await repository.recharge(benefitId, {
          amountCents: amount.value,
          rechargedOn: date.value,
          idempotencyKey: key.value,
        }),
      }));
    },

    async listRecharges(benefitId, cursor): Promise<Result<BenefitRechargePageV1>> {
      if (!isUuid(benefitId)) return benefitNotFound();
      let after: RechargePosition | null = null;
      if (cursor !== undefined) {
        const decoded = decodeRechargeCursor(cursor);
        if (!decoded.ok) return decoded;
        after = decoded.value;
      }
      // NFR1.72: one row more than the page says whether there is a next one.
      const rows = await repository.listRecharges(benefitId, after, RECHARGE_PAGE_SIZE + 1);
      if (rows.length === 0 && after === null && !(await repository.find(benefitId))) {
        return benefitNotFound();
      }
      const items = rows.slice(0, RECHARGE_PAGE_SIZE);
      const last = items.at(-1);
      return ok({
        items,
        nextCursor: rows.length > RECHARGE_PAGE_SIZE && last ? encodeRechargeCursor(last) : null,
      });
    },

    async deleteRecharge(rechargeId) {
      if (!isUuid(rechargeId)) return notFound(BENEFIT_REASONS.rechargeNotFound);
      const deleted = await refusalsAsResult(() => repository.deleteRecharge(rechargeId));
      if (!deleted.ok) return deleted;
      return deleted.value ? ok(undefined) : notFound(BENEFIT_REASONS.rechargeNotFound);
    },

    async getUsage(benefitId, month) {
      if (!isMonthRef(month)) return validation("month", BENEFIT_REASONS.monthInvalid);
      if (!isUuid(benefitId)) return ok([]);
      return refusalsAsResult(() => repository.usage(benefitId, month));
    },

    async isMyActiveBenefit(benefitId) {
      if (!isUuid(benefitId)) return ok(false);
      return ok(await repository.isMyActive(benefitId));
    },
  };
}
