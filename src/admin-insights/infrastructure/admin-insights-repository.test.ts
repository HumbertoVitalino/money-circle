import { describe, expect, it, vi } from "vitest";
import type { PersonTx } from "@/platform/db/person-transaction";
import {
  AdminInsightsShapeError,
  createAdminInsightsRepository,
  InvalidSeriesDaysError,
  overviewFromJson,
  seriesFromJson,
} from "./admin-insights-repository";

// Intent 261213 (FR3, NFR1): the repository over the two restricted functions. The person's
// transaction is a double that answers one row (or raises) for each command, inside a savepoint.

const FUNNEL = {
  signups: { total: 1234, yesterday: 3 },
  activations: { total: 1000, yesterday: 2 },
  acceptances_signup: { total: 990, yesterday: 2 },
  acceptances_before_you_start: { total: 15, yesterday: 0 },
  shared_organizers: { total: 120, yesterday: 1 },
  invitations_sent: { total: 300, yesterday: 4 },
  invitations_accepted: { total: 200, yesterday: 1 },
  first_expenses: { total: 800, yesterday: 2 },
};

const OVERVIEW = {
  computed_at: "2026-12-13T13:00:00.123+00:00",
  yesterday: "2026-12-12",
  funnel: FUNNEL,
  usage: {
    active_7d: 40,
    active_30d: 90,
    expenses_yesterday: 57,
    people_with_card: 30,
    people_with_savings_box: 12,
    people_with_benefit: 8,
  },
  health: {
    requests: 2000,
    unexpected: 3,
    records: 57,
    record_p95_ms: 312,
    jobs: [
      {
        job: "record_daily_metrics",
        ran_at: "2026-12-13T06:00:01+00:00",
        ok: true,
        removed: 9,
        pending: 0,
      },
    ],
  },
};

const SERIES = {
  from: "2026-11-13",
  to: "2026-12-12",
  rows: [{ day: "2026-12-12", metric: "signups", value: 3 }],
  last_recorded_at: "2026-12-13T06:00:01+00:00",
};

function fakeTx(answer: unknown | (() => never)) {
  const queries: string[] = [];
  const execute = vi.fn(async (query: { queryChunks?: unknown[] }) => {
    queries.push(JSON.stringify(query.queryChunks ?? query));
    if (typeof answer === "function") (answer as () => never)();
    return [{ answer }];
  });
  const savepoint = { execute };
  const tx = {
    transaction: vi.fn(async (work: (sp: typeof savepoint) => Promise<unknown>) => work(savepoint)),
  };
  return { tx: tx as unknown as PersonTx, execute, transaction: tx.transaction, queries };
}

function refusing(code: string) {
  return () => {
    throw Object.assign(new Error("not allowed"), { code });
  };
}

describe("AdminInsightsRepository (FR3, NFR1)", () => {
  it("reads app.admin_overview into the contract's shape, in a savepoint", async () => {
    const { tx, transaction, queries } = fakeTx(OVERVIEW);
    const overview = await createAdminInsightsRepository(tx).overview();
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queries[0]).toContain("app.admin_overview()");
    expect(overview).toEqual({
      computedAt: new Date("2026-12-13T13:00:00.123Z"),
      yesterday: "2026-12-12",
      funnel: FUNNEL,
      usage: {
        active7d: 40,
        active30d: 90,
        expensesYesterday: 57,
        peopleWithCard: 30,
        peopleWithSavingsBox: 12,
        peopleWithBenefit: 8,
      },
      health: {
        requests: 2000,
        unexpected: 3,
        records: 57,
        recordP95Ms: 312,
        jobs: [
          {
            job: "record_daily_metrics",
            ranAt: new Date("2026-12-13T06:00:01Z"),
            ok: true,
            removed: 9,
            pending: 0,
          },
        ],
      },
    });
  });

  it("translates insufficient_privilege into 'not an administrator' (null)", async () => {
    const overview = createAdminInsightsRepository(fakeTx(refusing("42501")).tx);
    expect(await overview.overview()).toBeNull();
    expect(await overview.series(30)).toBeNull();
  });

  it("lets any other database error go up unchanged", async () => {
    const repository = createAdminInsightsRepository(fakeTx(refusing("57014")).tx);
    await expect(repository.overview()).rejects.toMatchObject({ code: "57014" });
    await expect(repository.series(90)).rejects.toMatchObject({ code: "57014" });
  });

  it("reads app.admin_series with 30 or 90 days", async () => {
    const { tx, queries } = fakeTx(SERIES);
    const series = await createAdminInsightsRepository(tx).series(90);
    expect(queries[0]).toContain("app.admin_series(");
    expect(series).toEqual({
      from: "2026-11-13",
      to: "2026-12-12",
      rows: [{ day: "2026-12-12", metric: "signups", value: 3 }],
      lastRecordedAt: new Date("2026-12-13T06:00:01Z"),
    });
  });

  it.each([7, 0, 31, 89, -30, 30.5, Number.NaN])(
    "refuses a window of %s days before the database",
    async (days) => {
      const { tx, execute } = fakeTx(SERIES);
      await expect(createAdminInsightsRepository(tx).series(days as 30)).rejects.toBeInstanceOf(
        InvalidSeriesDaysError,
      );
      expect(execute).not.toHaveBeenCalled();
    },
  );
});

describe("the shape of the answers", () => {
  it("a series never recorded answers lastRecordedAt null and no rows", () => {
    expect(seriesFromJson({ ...SERIES, rows: [], last_recorded_at: null })).toMatchObject({
      rows: [],
      lastRecordedAt: null,
    });
  });

  it("a day without records answers recordP95Ms null", () => {
    const overview = overviewFromJson({
      ...OVERVIEW,
      health: { ...OVERVIEW.health, records: 0, record_p95_ms: null, jobs: [] },
    });
    expect(overview.health.recordP95Ms).toBeNull();
    expect(overview.health.jobs).toEqual([]);
  });

  it.each([
    ["a missing funnel number", { ...OVERVIEW, funnel: { ...FUNNEL, signups: undefined } }],
    ["a negative count", { ...OVERVIEW, usage: { ...OVERVIEW.usage, active_7d: -1 } }],
    ["a fractional count", { ...OVERVIEW, usage: { ...OVERVIEW.usage, active_7d: 1.5 } }],
    ["a malformed day", { ...OVERVIEW, yesterday: "12/12/2026" }],
    ["an invalid instant", { ...OVERVIEW, computed_at: "ontem" }],
    ["jobs that are not a list", { ...OVERVIEW, health: { ...OVERVIEW.health, jobs: {} } }],
    ["not an object", null],
  ])("fails on %s instead of guessing a number", (_name, value) => {
    expect(() => overviewFromJson(value)).toThrow(AdminInsightsShapeError);
  });

  it("fails on a series number outside the closed list", () => {
    expect(() =>
      seriesFromJson({ ...SERIES, rows: [{ day: "2026-12-12", metric: "emails", value: 1 }] }),
    ).toThrow(AdminInsightsShapeError);
  });
});
