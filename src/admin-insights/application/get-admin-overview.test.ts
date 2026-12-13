import { describe, expect, it } from "vitest";
import type { AdminInsightsRepository } from "@/admin-insights/infrastructure/admin-insights-repository";
import { createInMemoryStore, inMemoryAdminInsights } from "@/testing/in-memory";
import { createAdminInsightsPort, getAdminOverview } from "./get-admin-overview";

// Intent 261213 (FR3.1, FR3.7, FR3.8): the panel over the in-memory double.

const NOW = new Date("2026-12-13T15:00:00Z");
const ADMIN = "00000000-0000-4000-8000-0000000000aa";
const ANA = "00000000-0000-4000-8000-0000000000bb";

function store() {
  const s = createInMemoryStore();
  s.now = () => NOW;
  s.admins.push(ADMIN);
  s.dailyMetrics.push(
    { day: "2026-12-12", metric: "signups", value: 3, recordedAt: NOW },
    { day: "2026-12-10", metric: "signups", value: 1, recordedAt: NOW },
  );
  return s;
}

describe("getAdminOverview", () => {
  it("answers the administrator the numbers and the completed series", async () => {
    const repository = inMemoryAdminInsights(store(), ADMIN);
    const result = await getAdminOverview({ repository }, 30);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.days).toBe(30);
    expect(result.value.overview.computedAt).toEqual(NOW);
    expect(result.value.series).toHaveLength(30);
    expect(result.value.series.at(-1)).toMatchObject({
      day: "2026-12-12",
      values: { signups: 3 },
    });
    // 2026-12-11 had no recording: "sem registro", never zero.
    expect(result.value.series.at(-2)?.values.signups).toBeNull();
    expect(result.value.series.at(-3)?.values.signups).toBe(1);
    expect(result.value.lastRecordedAt).toEqual(NOW);
  });

  it("answers 90 days when asked", async () => {
    const port = createAdminInsightsPort({ repository: inMemoryAdminInsights(store(), ADMIN) });
    const result = await port.panel(90);
    expect(result.ok && result.value.series).toHaveLength(90);
  });

  it("answers NOT_FOUND to anyone who is not an administrator", async () => {
    const result = await getAdminOverview({ repository: inMemoryAdminInsights(store(), ANA) }, 30);
    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND", reason: "admin.notFound" } });
  });

  it("answers NOT_FOUND when the series is refused after the numbers", async () => {
    const real = inMemoryAdminInsights(store(), ADMIN);
    const repository: AdminInsightsRepository = {
      overview: () => real.overview(),
      series: async () => null,
    };
    expect((await getAdminOverview({ repository }, 30)).ok).toBe(false);
  });

  it("an empty series still answers every day of the window", async () => {
    const empty = createInMemoryStore();
    empty.now = () => NOW;
    empty.admins.push(ADMIN);
    const result = await getAdminOverview({ repository: inMemoryAdminInsights(empty, ADMIN) }, 30);
    expect(result.ok && result.value.series).toHaveLength(30);
    expect(result.ok && result.value.lastRecordedAt).toBeNull();
  });

  it("refuses a malformed window from the database", async () => {
    const real = inMemoryAdminInsights(store(), ADMIN);
    const repository: AdminInsightsRepository = {
      overview: () => real.overview(),
      series: async () => ({
        from: "2026-12-12",
        to: "2026-12-01",
        rows: [],
        lastRecordedAt: null,
      }),
    };
    expect(await getAdminOverview({ repository }, 30)).toEqual({
      ok: false,
      error: { code: "VALIDATION", reason: "admin.seriesRange" },
    });
  });
});
