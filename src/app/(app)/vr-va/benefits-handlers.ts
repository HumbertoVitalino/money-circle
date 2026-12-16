// The VR/VA screen, server side (intent 261206, U7: R14 and the "VR/VA" block; F1 to F7). Each
// action checks the origin and the session first (guarded, isSameOrigin), validates the input at
// the boundary with zod, and is logged and measured with its benefits.* code and the ids of the
// benefit and of the recharge, never a name or a value (NFR7.30, NFR7.31). No action receives a
// person identifier (BR4.1). Amounts arrive as the text the person typed in reais and become
// integer cents by parseAmountInput; the domain checks their range (BR1.3).
import { z } from "zod";
import {
  archiveBenefitFor,
  BENEFITS_ROUTES,
  type BenefitUsageData,
  createBenefitFor,
  deleteRechargeFor,
  loadBenefitsFor,
  loadRechargesFor,
  rechargeFor,
  renameBenefitFor,
  restoreBenefitFor,
  usageFor,
} from "@/app/_server/benefits-use-cases";
import { kindLabel } from "@/benefits/domain/benefit";
import type { BenefitRechargePageV1, BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import type { Identity, PersonSession } from "@/platform/auth/identity";
import type { LogFields } from "@/platform/log/observe";
import { parseAmountInput } from "@/shared-kernel/amount-input";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type ActionResult, type AppDeps, fromResult, guarded } from "../app-handlers";
import { benefitsMessage, kindTakenMessage } from "../messages";

// Bounds what reaches the domain, which checks the 40 characters, the amounts and the dates
// (BR1.1, BR1.3).
const name = z.string().max(1_000);
const amount = z.string().max(40);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const kind = z.enum(["vr", "va"]);
const benefitTarget = z.object({ benefitId: z.uuid() });

const createInput = z.object({ kind, name });
const renameInput = benefitTarget.extend({ name });
const rechargeInput = benefitTarget.extend({ amount, rechargedOn: date, idempotencyKey: z.uuid() });
const rechargeTarget = benefitTarget.extend({ rechargeId: z.uuid() });
const rechargesInput = benefitTarget.extend({
  cursor: z.string().min(1).max(200).nullable().optional(),
});
const usageInput = benefitTarget.extend({ month });

function invalidInput<T>(): ActionResult<T> {
  return { ok: false, kind: "validation", reason: "input", message: benefitsMessage("input") };
}

/**
 * The pt-BR text of a refusal. "Você já tem um VR." names the kind: the creation knows it from the
 * input; the restoration reads it again in a new transaction, only for the screen (BR1.1, BR1.6).
 */
async function messageOf(
  reason: string,
  session: PersonSession,
  input: { benefitId?: string; kind?: "vr" | "va" },
): Promise<string> {
  if (reason === "benefit.kindTaken") {
    let taken = input.kind;
    if (!taken && input.benefitId) {
      const listed = await loadBenefitsFor(session);
      taken = listed.ok
        ? listed.value.find((b) => b.benefitId === input.benefitId)?.kind
        : undefined;
    }
    if (taken) return kindTakenMessage(kindLabel(taken));
  }
  return benefitsMessage(reason);
}

/**
 * The frame of every Benefits action: the input parsed by `schema`, the ids of the benefit and of
 * the recharge on the line, and the reason of a refusal turned into its pt-BR text.
 */
function handle<Input extends object, Output>(
  route: string,
  schema: z.ZodType<Input>,
  run: (session: PersonSession, input: Input) => Promise<Result<Output>>,
  fieldsOf?: (value: Output) => LogFields,
) {
  return (raw: unknown, deps: AppDeps): Promise<ActionResult<Output>> => {
    const parsed = schema.safeParse(raw);
    const input = parsed.success ? parsed.data : null;
    const ids = (input ?? {}) as { benefitId?: unknown; rechargeId?: unknown; kind?: unknown };
    const benefitId = typeof ids.benefitId === "string" ? ids.benefitId : undefined;
    const fields: LogFields = {};
    if (benefitId) fields.benefitId = benefitId;
    if (typeof ids.rechargeId === "string") fields.rechargeId = ids.rechargeId;
    const asked = ids.kind === "vr" || ids.kind === "va" ? ids.kind : undefined;
    return guarded(
      route,
      deps,
      async (identity: Identity) => {
        if (input === null) return invalidInput<Output>();
        const answer = fromResult(await run(identity, input));
        if (answer.ok || !answer.reason) return answer;
        return {
          ...answer,
          message: await messageOf(answer.reason, identity, { benefitId, kind: asked }),
        };
      },
      {
        fields,
        fieldsOf: (value) => {
          const result = value as ActionResult<Output>;
          return result.ok && fieldsOf ? fieldsOf(result.value) : {};
        },
      },
    );
  };
}

// F1, F7: create, rename, archive and restore.
export const handleCreateBenefit = handle<z.infer<typeof createInput>, BenefitV1>(
  BENEFITS_ROUTES.create,
  createInput,
  createBenefitFor,
  (benefit) => ({ benefitId: benefit.benefitId }),
);
export const handleRenameBenefit = handle(BENEFITS_ROUTES.rename, renameInput, renameBenefitFor);
export const handleArchiveBenefit = handle(
  BENEFITS_ROUTES.archive,
  benefitTarget,
  archiveBenefitFor,
);
export const handleRestoreBenefit = handle(
  BENEFITS_ROUTES.restore,
  benefitTarget,
  restoreBenefitFor,
);

// F2: a recharge, with the key the form created when it opened.
export const handleRecharge = handle<z.infer<typeof rechargeInput>, { rechargeId: string }>(
  BENEFITS_ROUTES.recharge,
  rechargeInput,
  (session, input) =>
    rechargeFor(session, {
      benefitId: input.benefitId,
      amountCents: parseAmountInput(input.amount),
      rechargedOn: input.rechargedOn,
      idempotencyKey: input.idempotencyKey,
    }),
  (done) => ({ rechargeId: done.rechargeId }),
);

// F3: the history, a page at a time, and the deletion of a recharge.
export const handleDeleteRecharge = handle(
  BENEFITS_ROUTES.deleteRecharge,
  rechargeTarget,
  (session, input: z.infer<typeof rechargeTarget>) =>
    deleteRechargeFor(session, { rechargeId: input.rechargeId }),
);
export const handleLoadRecharges = handle<z.infer<typeof rechargesInput>, BenefitRechargePageV1>(
  BENEFITS_ROUTES.recharges,
  rechargesInput,
  loadRechargesFor,
);

// F6: "Onde gastei" of another month or another benefit.
export const handleLoadUsage = handle<z.infer<typeof usageInput>, BenefitUsageData>(
  BENEFITS_ROUTES.usage,
  usageInput,
  usageFor,
);
