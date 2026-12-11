// Composition of the Benefits use cases for the screens (server only), intent 261206 U7. Every call
// opens the person's transaction (path 1) and runs BenefitsPortV1 over that `tx`, so each action
// writes everything or nothing; none takes a person (BR4.1) and none uses a service key. R14
// (/vr-va) and the "VR/VA" block of the panel read and write only through here.
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import type {
  BenefitRechargeInputV1,
  BenefitRechargePageV1,
  BenefitsPortV1,
  BenefitV1,
} from "@/benefits/contracts/benefits-port.v1";
import { type UsageView, usageView } from "@/benefits/domain/usage";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import { isSessionRevoked } from "@/platform/db/errors";
import { correlationIdFrom, observe } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  civilDateInSaoPaulo,
  type CivilDate,
  monthOf,
  type MonthRef,
} from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";
import { servicesFor } from "./use-cases";

/** NFR7.30: the codes of U7. */
export const BENEFITS_ROUTES = {
  list: "benefits.list",
  create: "benefits.create",
  rename: "benefits.rename",
  archive: "benefits.archive",
  restore: "benefits.restore",
  recharge: "benefits.recharge",
  deleteRecharge: "benefits.delete_recharge",
  recharges: "benefits.recharges",
  usage: "benefits.usage",
} as const;

function run<T>(
  session: PersonSession,
  work: (benefits: BenefitsPortV1) => Promise<T>,
): Promise<T> {
  return withPersonTransaction(session, (tx: PersonTx) =>
    work(createBenefitsPort({ repository: createBenefitRepository(tx) })),
  );
}

/**
 * F6 (BR1.7): the month's use of one benefit, one line per organizer and category with the names
 * the screen shows ("Organizador que você deixou" for the organizers she left), the total and the
 * count; `benefitId` null when she has no active benefit.
 */
export interface BenefitUsageData extends UsageView {
  benefitId: string | null;
  month: MonthRef;
}

/** A part of R14 that was read, or that could not be (its own warning, the rest stays). */
export type Readable<T> = { ok: true; value: T } | { ok: false };

export interface BenefitsScreenData {
  benefits: Readable<BenefitV1[]>;
  usage: Readable<BenefitUsageData>;
  month: MonthRef;
  today: CivilDate;
}

/**
 * A refusal or an unexpected failure of one part becomes "not read"; it was already logged with its
 * code by its own line. A revoked session goes up, so the page goes to "Sessão encerrada".
 */
async function readable<T>(work: Promise<Result<T>>): Promise<Readable<T>> {
  try {
    const result = await work;
    return result.ok ? result : { ok: false };
  } catch (error) {
    if (isSessionRevoked(error)) throw error;
    return { ok: false };
  }
}

const outcome = <T>(result: Result<T>) => (result.ok ? "ok" : result.error.code);

/** F1, F9 (BR1.2): her benefits with their balance, the archived ones too. */
export function loadBenefitsFor(
  session: PersonSession,
  options: { correlationId?: string } = {},
): Promise<Result<BenefitV1[]>> {
  return observe(
    BENEFITS_ROUTES.list,
    correlationIdFrom(options.correlationId),
    () => run(session, (benefits) => benefits.listBenefits()),
    outcome,
  );
}

/** The first active benefit, VR before VA: the one "Onde gastei" opens with (F6.2). */
export function firstActive(benefits: BenefitV1[]): BenefitV1 | null {
  const active = benefits.filter((b) => !b.archived);
  return active.find((b) => b.kind === "vr") ?? active[0] ?? null;
}

/**
 * F6 (BR1.7): the month's use of one of her benefits, with the names of the organizers and
 * categories, in one transaction. Without `benefitId`, her first active benefit (or nothing). Not
 * logged here: the action logs it as benefits.usage, and the page through loadUsageFor.
 */
export function usageFor(
  session: PersonSession,
  input: { benefitId?: string | null; month: MonthRef },
): Promise<Result<BenefitUsageData>> {
  return withPersonTransaction(session, async (tx) => {
    const services = servicesFor(tx, session.personId);
    let benefitId = input.benefitId ?? null;
    if (benefitId === null) {
      const listed = await services.benefits.listBenefits();
      if (!listed.ok) return listed;
      benefitId = firstActive(listed.value)?.benefitId ?? null;
    }
    if (benefitId === null) {
      return ok({ benefitId: null, month: input.month, lines: [], totalCents: 0, count: 0 });
    }
    const usage = await services.benefits.getUsage(benefitId, input.month);
    if (!usage.ok) return usage;
    const organizerIds = [
      ...new Set(usage.value.flatMap((row) => (row.organizerId ? [row.organizerId] : []))),
    ];
    const organizers = organizerIds.length ? await services.organizers.listMyOrganizers() : ok([]);
    const organizerNames = new Map(
      (organizers.ok ? organizers.value : []).map((o) => [o.organizerId, o.name]),
    );
    const categoryNames = new Map<string, string>();
    for (const organizerId of organizerIds) {
      const ids = usage.value.flatMap((row) =>
        row.organizerId === organizerId && row.categoryId ? [row.categoryId] : [],
      );
      const names = await services.categories.getCategoryNames(organizerId, ids);
      for (const c of names.ok ? names.value : []) categoryNames.set(c.categoryId, c.name);
    }
    const view = usageView(usage.value, {
      organizer: (id) => organizerNames.get(id) ?? null,
      category: (id) => categoryNames.get(id) ?? null,
    });
    return ok({ benefitId, month: input.month, ...view });
  });
}

/** usageFor, logged as benefits.usage (NFR7.31), for the page. */
export function loadUsageFor(
  session: PersonSession,
  input: { benefitId?: string | null; month: MonthRef },
  options: { correlationId?: string } = {},
): Promise<Result<BenefitUsageData>> {
  return observe(
    BENEFITS_ROUTES.usage,
    correlationIdFrom(options.correlationId),
    () => usageFor(session, input),
    outcome,
    {
      fieldsOf: (value) => {
        const result = value as Result<BenefitUsageData>;
        return result.ok && result.value.benefitId ? { benefitId: result.value.benefitId } : {};
      },
    },
  );
}

/**
 * R14 (F1, F6; NFR1.69): her benefits and the use of the current month read at the same time, each
 * with its own failure. The use opens on her first active benefit.
 */
export async function loadBenefitsScreenFor(
  session: PersonSession,
  options: { correlationId?: string; now?: Date } = {},
): Promise<BenefitsScreenData> {
  const now = options.now ?? new Date();
  const month = monthOf(now);
  const [benefits, usage] = await Promise.all([
    readable(loadBenefitsFor(session, options)),
    readable(loadUsageFor(session, { month }, options)),
  ]);
  return { benefits, usage, month, today: civilDateInSaoPaulo(now) };
}

export function createBenefitFor(
  session: PersonSession,
  input: { kind: "vr" | "va"; name: string },
): Promise<Result<BenefitV1>> {
  return run(session, (benefits) => benefits.createBenefit(input.kind, input.name));
}

export function renameBenefitFor(
  session: PersonSession,
  input: { benefitId: string; name: string },
): Promise<Result<void>> {
  return run(session, (benefits) => benefits.renameBenefit(input.benefitId, input.name));
}

export function archiveBenefitFor(
  session: PersonSession,
  input: { benefitId: string },
): Promise<Result<void>> {
  return run(session, (benefits) => benefits.archiveBenefit(input.benefitId));
}

export function restoreBenefitFor(
  session: PersonSession,
  input: { benefitId: string },
): Promise<Result<void>> {
  return run(session, (benefits) => benefits.restoreBenefit(input.benefitId));
}

export function rechargeFor(
  session: PersonSession,
  input: { benefitId: string } & BenefitRechargeInputV1,
): Promise<Result<{ rechargeId: string }>> {
  return run(session, (benefits) =>
    benefits.recharge(input.benefitId, {
      amountCents: input.amountCents,
      rechargedOn: input.rechargedOn,
      idempotencyKey: input.idempotencyKey,
    }),
  );
}

export function deleteRechargeFor(
  session: PersonSession,
  input: { rechargeId: string },
): Promise<Result<void>> {
  return run(session, (benefits) => benefits.deleteRecharge(input.rechargeId));
}

/** F3 (NFR1.72): one page of the recharges of a benefit, 50 at a time. */
export function loadRechargesFor(
  session: PersonSession,
  input: { benefitId: string; cursor?: string | null },
): Promise<Result<BenefitRechargePageV1>> {
  return run(session, (benefits) =>
    benefits.listRecharges(input.benefitId, input.cursor ?? undefined),
  );
}
