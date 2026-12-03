// Ledger application: "Lançamentos recorrentes" in the Profile (T11, F5). Lists the active series
// of the current organizer (without an end, or ending after the current month) and ends one from
// a chosen month (BR15.5): the end month is recorded and that month's and the later occurrences
// are deleted; from the start month on, the series and every occurrence go away.
import type { CategoriesPortU1 } from "@/categories/application/categories-port";
import { isActiveSeries, planEnd, validateEndMonth } from "@/ledger/domain/recurring-rules";
import type { RecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import type { OrganizersPortU1 } from "@/organizers/application/organizers-port";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { isUuid, notFound, ok, validation } from "@/shared-kernel/result";

export interface RecurringItem {
  seriesId: string;
  kind: "expense" | "income";
  amountCents: number;
  categoryName: string;
  description: string | null;
  dayOfMonth: number;
  startMonth: string;
  endMonth: string | null;
}

export interface RecurringDeps {
  organizers: Pick<OrganizersPortU1, "requireActiveMembership">;
  categories: Pick<CategoriesPortU1, "getCategoryNames">;
  series: RecurringSeriesRepository;
  now?: () => Date;
}

/** F5.1: the active series of the organizer, with their category names. */
export async function listRecurring(
  input: { organizerId: string },
  deps: RecurringDeps,
): Promise<Result<RecurringItem[]>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  const currentMonth = monthOf((deps.now ?? (() => new Date()))());
  const active = (await deps.series.listActive(input.organizerId, currentMonth)).filter((s) =>
    isActiveSeries(s, currentMonth),
  );
  const names = await deps.categories.getCategoryNames(input.organizerId, [
    ...new Set(active.map((s) => s.categoryId)),
  ]);
  const byId = new Map((names.ok ? names.value : []).map((c) => [c.categoryId, c.name]));
  return ok(
    active.map((s) => ({
      seriesId: s.seriesId,
      kind: s.kind,
      amountCents: s.amountCents,
      categoryName: byId.get(s.categoryId) ?? "",
      description: s.description,
      dayOfMonth: s.dayOfMonth,
      startMonth: s.startMonth,
      endMonth: s.endMonth,
    })),
  );
}

/** F5.2, BR15.5: "Encerrar a partir de…" a month. Any active member may end a series (BR15.9). */
export async function endRecurring(
  input: { organizerId: string; seriesId: string; fromMonth: string },
  deps: RecurringDeps,
): Promise<Result<{ seriesId: string; deleted: boolean }>> {
  const membership = await deps.organizers.requireActiveMembership(input.organizerId);
  if (!membership.ok) return membership;
  if (!isMonthRef(input.fromMonth)) return validation("month", "month.invalid");
  const series = isUuid(input.seriesId) ? await deps.series.findById(input.seriesId) : null;
  if (!series || series.organizerId !== input.organizerId) return notFound("series.not_found");
  const month = validateEndMonth(series, input.fromMonth);
  if (!month.ok) return month;

  const plan = planEnd(series, month.value);
  if (plan.action === "delete-all") {
    await deps.series.deleteWithOccurrences(series.seriesId);
    return ok({ seriesId: series.seriesId, deleted: true });
  }
  if (plan.action === "end") {
    await deps.series.end(series.seriesId, plan.month);
    await deps.series.deleteOccurrencesFrom(series.seriesId, plan.month);
  }
  return ok({ seriesId: series.seriesId, deleted: false });
}
