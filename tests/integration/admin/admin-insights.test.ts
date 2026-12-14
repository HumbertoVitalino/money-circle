import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  arrangeBalanceVolume,
  type BalanceVolume,
  dropBalanceVolume,
} from "../support/balance-volume";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asLivePerson,
  asPerson,
  createAuthUser,
  expectDbError,
  type PersonalSpace,
  SQLSTATE,
  type Sql,
  type TestPerson,
} from "../support/db";
import {
  arrangeSeries,
  currentMonth,
  ensureAs,
  occurrencesOf,
  shiftMonth,
} from "../support/ledger";
import { arrangeMember, arrangeShared } from "../support/organizers";

// Intent 261213-pre-release-admin (FR2, FR3.3 to FR3.8, FR4, NFR1 to NFR3, NFR6): the two new
// private tables, the daily job and the two restricted functions of the administrator's panel,
// against the local Supabase with every migration re-applied from scratch.

let admin: Sql;
let app: Sql;

beforeAll(() => {
  admin = adminSql();
  app = appServerSql();
});

/** A confirmed person with her profile and personal space (one expense registered now). */
async function person(prefix: string): Promise<TestPerson & { space: PersonalSpace }> {
  const created = await createAuthUser(prefix);
  const space = await arrangePersonalSpace(app, created);
  return { ...created, space };
}

/** Puts `who` in private.admin as the database owner, as docs/operacao/admin.md does. */
async function makeAdmin(who: TestPerson): Promise<void> {
  await admin`insert into private.admin (person_id) values (${who.id}) on conflict do nothing`;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function overviewAs(who: TestPerson): Promise<Record<string, Json>> {
  return asLivePerson(app, who, async (tx) => {
    const [row] = await tx<{ overview: Record<string, Json> }[]>`
      select app.admin_overview() as overview`;
    return row!.overview;
  });
}

function seriesAs(who: TestPerson, days: number): Promise<Record<string, Json>> {
  return asLivePerson(app, who, async (tx) => {
    const [row] = await tx<{ series: Record<string, Json> }[]>`
      select app.admin_series(${days}) as series`;
    return row!.series;
  });
}

/** Every key of a JSON value, at any depth. */
function keysOf(value: Json): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

/** Every string of a JSON value, at any depth. */
function stringsOf(value: Json): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(stringsOf);
  return [];
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PERSONAL_KEY = /(^|_)(id|ids|name|names|email|emails|person|cents|amount|organizer)($|_)/i;

describe("private.admin and private.daily_metric (NFR1)", () => {
  it("have Row Level Security enabled and forced", async () => {
    const rows = await admin<{ name: string; enabled: boolean; forced: boolean }[]>`
      select c.oid::regclass::text as name, c.relrowsecurity as enabled,
             c.relforcerowsecurity as forced
      from pg_class c
      where c.oid in ('private.admin'::regclass, 'private.daily_metric'::regclass)
      order by 1`;
    expect(rows).toEqual([
      { name: "private.admin", enabled: true, forced: true },
      { name: "private.daily_metric", enabled: true, forced: true },
    ]);
  });

  it.each(["private.admin", "private.daily_metric"])(
    "%s refuses reading and writing to authenticated, anon and app_server",
    async (table) => {
      for (const role of ["authenticated", "anon"]) {
        await expectDbError(
          admin.begin(async (tx) => {
            await tx.unsafe(`set local role ${role}`);
            await tx.unsafe(`select 1 from ${table}`);
          }),
          SQLSTATE.insufficientPrivilege,
        );
        await expectDbError(
          admin.begin(async (tx) => {
            await tx.unsafe(`set local role ${role}`);
            await tx.unsafe(`delete from ${table}`);
          }),
          SQLSTATE.insufficientPrivilege,
        );
      }
      await expectDbError(app.unsafe(`select 1 from ${table}`), SQLSTATE.insufficientPrivilege);
      await expectDbError(app.unsafe(`delete from ${table}`), SQLSTATE.insufficientPrivilege);
    },
  );

  it("a person cannot add herself to private.admin", async () => {
    const ana = await person("adm-self");
    await expectDbError(
      asPerson(app, ana.id, (tx) => tx`insert into private.admin (person_id) values (${ana.id})`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("app.user_profile stays the only table outside auth that references auth.users", async () => {
    const rows = await admin<{ r: string }[]>`select r from private.auth_users_references() r`;
    expect(rows.map((row) => row.r)).toEqual(["app.user_profile"]);
  });

  it("the account deletion takes the administrator out of private.admin (FR2.3)", async () => {
    const created = await createAuthUser("adm-del");
    await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
                values (${created.id}, 'Pessoa', ${created.email}, now())`;
    await makeAdmin(created);
    await asPerson(app, created.id, async (tx) => {
      await tx`select set_config('app.account_deleting', 'on', true)`;
      await tx`select app.delete_my_account()`;
    });
    const rows = await admin`select 1 from private.admin where person_id = ${created.id}`;
    expect(rows).toHaveLength(0);
  });

  it("only the closed list of numbers and non-negative counts are accepted (FR4.1)", async () => {
    await expectDbError(
      admin`insert into private.daily_metric (day, metric, value)
            values ('2019-01-01', 'emails', 1)`,
      SQLSTATE.checkViolation,
    );
    await expectDbError(
      admin`insert into private.daily_metric (day, metric, value)
            values ('2019-01-01', 'signups', -1)`,
      SQLSTATE.checkViolation,
    );
  });
});

describe("app.admin_overview and app.admin_series refuse anyone but the administrator (FR3.1, NFR1)", () => {
  it("a person outside private.admin gets insufficient_privilege, without detail", async () => {
    const bia = await person("adm-no");
    let caught: { code?: string; message?: string; detail?: string } | undefined;
    try {
      await overviewAs(bia);
    } catch (error) {
      caught = error as typeof caught;
    }
    expect(caught?.code).toBe(SQLSTATE.insufficientPrivilege);
    expect(caught?.message).toBe("not allowed");
    expect(caught?.detail).toBeUndefined();
    await expectDbError(seriesAs(bia, 30), SQLSTATE.insufficientPrivilege);
  });

  it("anon and app_server cannot execute them", async () => {
    await expectDbError(
      admin.begin(async (tx) => {
        await tx.unsafe("set local role anon");
        await tx.unsafe("select app.admin_overview()");
      }),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(app`select app.admin_overview()`, SQLSTATE.insufficientPrivilege);
    await expectDbError(app`select app.admin_series(30)`, SQLSTATE.insufficientPrivilege);
  });

  it("the internal functions are not executable by authenticated nor app_server", async () => {
    const ana = await person("adm-int");
    await makeAdmin(ana);
    await expectDbError(
      asLivePerson(
        app,
        ana,
        (tx) => tx`select * from private.metric_counts(current_date, current_date)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(app`select private.record_daily_metrics()`, SQLSTATE.insufficientPrivilege);
  });

  it("the administrator gets the numbers, only counts (FR3.3, NFR2)", async () => {
    const ana = await person("adm-yes");
    await makeAdmin(ana);
    const overview = await overviewAs(ana);
    expect(Object.keys(overview).sort()).toEqual([
      "computed_at",
      "funnel",
      "health",
      "usage",
      "yesterday",
    ]);
    const funnel = overview.funnel as Record<string, { total: number; yesterday: number }>;
    expect(Object.keys(funnel).sort()).toEqual([
      "acceptances_before_you_start",
      "acceptances_signup",
      "activations",
      "first_expenses",
      "invitations_accepted",
      "invitations_sent",
      "shared_organizers",
      "signups",
    ]);
    for (const value of Object.values(funnel)) {
      expect(Number.isInteger(value.total)).toBe(true);
      expect(Number.isInteger(value.yesterday)).toBe(true);
    }
    // NFR2: no key of a person, of a name, of an email or of an amount in reais; no identifier.
    expect(keysOf(overview).filter((key) => PERSONAL_KEY.test(key))).toEqual([]);
    expect(stringsOf(overview).filter((text) => UUID.test(text) || text.includes("@"))).toEqual([]);
    const series = await seriesAs(ana, 30);
    expect(keysOf(series).filter((key) => PERSONAL_KEY.test(key))).toEqual([]);
    expect(stringsOf(series).filter((text) => UUID.test(text) || text.includes("@"))).toEqual([]);
  });

  it("app.admin_series accepts only 30 or 90 days", async () => {
    const ana = await person("adm-days");
    await makeAdmin(ana);
    await expectDbError(seriesAs(ana, 7), "22023");
    await expectDbError(seriesAs(ana, 0), "22023");
    const thirty = await seriesAs(ana, 30);
    const ninety = await seriesAs(ana, 90);
    const span = (s: Record<string, Json>) =>
      (Date.parse(String(s.to)) - Date.parse(String(s.from))) / 86_400_000 + 1;
    expect(span(thirty)).toBe(30);
    expect(span(ninety)).toBe(90);
  });
});

describe("the counts of a seeded day (FR3.4, FR3.5, premises)", () => {
  // A fixed Brasília day long before every other test's data, so the counts are only these.
  const DAY = "2019-07-14";
  const AT = `${DAY}T12:00:00-03:00`;
  let p1: TestPerson & { space: PersonalSpace };
  let p2: TestPerson & { space: PersonalSpace };
  let before: Record<string, Json>;
  let boss: TestPerson;

  beforeAll(async () => {
    boss = await person("adm-boss");
    await makeAdmin(boss);
    // Three invitation emails counted by the application counter on that UTC day. It is in place
    // before the baseline: whether an old counter enters the total depends on the last recorded
    // day of the series, which is the same before and after.
    await admin`insert into private.invite_quota (key_hash, kind, window_start, count)
                values ('app', 'app', ${`${DAY}T00:00:00Z`}::timestamptz, 3)`;
    before = await overviewAs(boss);

    p1 = await person("adm-p1");
    p2 = await person("adm-p2");
    // Sign-ups and activation of the seeded day; p2 is activated today.
    await admin`update auth.users set created_at = ${AT}::timestamptz
                where id = any(${[p1.id, p2.id]}::uuid[])`;
    await admin`update app.user_profile set activated_at = ${AT}::timestamptz
                where person_id = ${p1.id}`;
    // One acceptance by each channel.
    await admin`insert into app.policy_acceptance (person_id, policy_version, terms_version,
                                                   accepted_at, channel)
                values (${p1.id}, 'adm-v1', 'adm-v1', ${AT}::timestamptz, 'signup-form'),
                       (${p2.id}, 'adm-v1', 'adm-v1', ${AT}::timestamptz, 'before-you-start')`;
    // A shared organizer of p1 with p2 as member, both on the seeded day.
    const shared = await arrangeShared(app, p1, "Casa Admin");
    await admin`update app.organizer set created_at = ${AT}::timestamptz
                where id = ${shared.organizerId}`;
    await arrangeMember(admin, shared.organizerId, p2, new Date(AT));
    // Three more today, always after the last recorded day.
    await admin`insert into private.invite_quota (key_hash, kind, window_start, count)
                values ('app', 'app',
                        to_timestamp(floor(extract(epoch from now()) / 86400) * 86400), 3)
                on conflict (kind, key_hash, window_start)
                do update set count = private.invite_quota.count + 3`;
    // p1's first expense (the one of her personal space) and a second one, on the seeded day.
    await asPerson(app, p1.id, async (tx) => {
      await tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                            occurred_on, author_membership_id, idempotency_key)
               values (${p1.space.organizerId}, 'expense', 1200, ${p1.space.expenseCategoryId},
                       current_date, ${p1.space.membershipId}, ${randomUUID()})`;
    });
    await admin`update app.transaction set created_at = ${AT}::timestamptz
                where author_membership_id = ${p1.space.membershipId}`;
    // A recurring occurrence written by the database for p2, moved to the seeded day: it is not
    // an expense she registered, so it counts nowhere.
    const month = await currentMonth(admin);
    const seriesId = await arrangeSeries(admin, {
      organizerId: p2.space.organizerId,
      authorMembershipId: p2.space.membershipId,
      categoryId: p2.space.expenseCategoryId,
      startMonth: month,
      lastMaterializedMonth: shiftMonth(month, -1),
    });
    await ensureAs(app, p2, p2.space.organizerId, month);
    expect(await occurrencesOf(admin, seriesId)).toHaveLength(1);
    await admin`update app.transaction set created_at = ${AT}::timestamptz
                where recurring_series_id = ${seriesId}`;
  });

  it("private.metric_counts answers every number of every day, zero when nothing happened", async () => {
    const rows = await admin<{ day: string; metric: string; value: string }[]>`
      select to_char(c.day, 'YYYY-MM-DD') as day, c.metric, c.value::text as value
      from private.metric_counts(${DAY}::date, ${DAY}::date + 1) c`;
    expect(rows).toHaveLength(18);
    const onDay = Object.fromEntries(
      rows.filter((row) => row.day === DAY).map((row) => [row.metric, Number(row.value)]),
    );
    expect(onDay).toEqual({
      signups: 2,
      activations: 1,
      acceptances_signup: 1,
      acceptances_before_you_start: 1,
      shared_organizers: 1,
      invitations_sent: 3,
      invitations_accepted: 1,
      first_expenses: 1,
      expenses_recorded: 2,
    });
    const next = rows.filter((row) => row.day !== DAY);
    expect(next.every((row) => row.value === "0")).toBe(true);
  });

  it("the totals of app.admin_overview grow by the seeded rows", async () => {
    const after = await overviewAs(boss);
    const total = (o: Record<string, Json>, metric: string) =>
      (o.funnel as Record<string, { total: number }>)[metric]!.total;
    const growth = Object.fromEntries(
      Object.keys(after.funnel as object).map((m) => [m, total(after, m) - total(before, m)]),
    );
    expect(growth).toEqual({
      signups: 2,
      activations: 2,
      acceptances_signup: 1,
      acceptances_before_you_start: 1,
      shared_organizers: 1,
      invitations_sent: 3,
      invitations_accepted: 1,
      first_expenses: 2,
    });
    expect(Date.parse(String(after.computed_at))).toBeGreaterThan(Date.now() - 60_000);
  });

  it("uso: active people, cards, savings boxes and VR/VA (FR3.5)", async () => {
    const usage = (await overviewAs(boss)).usage as Record<string, number>;
    await asPerson(app, p2.id, async (tx) => {
      await tx`insert into app.card (person_id, name, closing_day) values (${p2.id}, 'Cartão', 5)`;
      await tx`insert into app.savings_box (name) values ('Reserva')`;
      await tx`insert into app.benefit (kind, name) values ('vr', 'VR')`;
    });
    const after = (await overviewAs(boss)).usage as Record<string, number>;
    expect(after.people_with_card).toBe(usage.people_with_card! + 1);
    expect(after.people_with_savings_box).toBe(usage.people_with_savings_box! + 1);
    expect(after.people_with_benefit).toBe(usage.people_with_benefit! + 1);
    // p2 registered her personal space's expense now; p1's are on 2019-07-14.
    expect(after.active_7d).toBeGreaterThanOrEqual(1);
    expect(after.active_30d).toBeGreaterThanOrEqual(after.active_7d!);
    expect(Number.isInteger(after.expenses_yesterday)).toBe(true);
  });

  it("saúde: yesterday's requests and the last run of each job (FR3.6)", async () => {
    await admin`insert into private.request_metric (day, route, outcome, duration_ms)
                select (now() at time zone 'America/Sao_Paulo')::date - 1, r, o, d
                from (values ('transaction.record', 'ok', 100),
                             ('transaction.record', 'ok', 300),
                             ('category.list', 'unexpected', 50)) as v(r, o, d)`;
    await admin`select private.purge_recovery_link_use()`;
    const health = (await overviewAs(boss)).health as Record<string, Json>;
    expect(health.requests).toBeGreaterThanOrEqual(3);
    expect(health.unexpected).toBeGreaterThanOrEqual(1);
    expect(health.records).toBeGreaterThanOrEqual(2);
    expect(typeof health.record_p95_ms).toBe("number");
    const jobs = health.jobs as { job: string; ok: boolean; ran_at: string }[];
    const purge = jobs.find((job) => job.job === "purge_recovery_link_use");
    expect(purge).toMatchObject({ ok: true, removed: 0, pending: 0 });
    expect(new Set(jobs.map((job) => job.job)).size).toBe(jobs.length);
  });
});

describe("private.record_daily_metrics (FR4.1 to FR4.4)", () => {
  async function yesterdayRows() {
    return admin<{ metric: string; value: string; recorded_at: Date }[]>`
      select metric, value::text as value, recorded_at from private.daily_metric
      where day = (now() at time zone 'America/Sao_Paulo')::date - 1
      order by metric`;
  }

  async function lastRun() {
    const [row] = await admin<{ removed: number; pending: number; ok: boolean }[]>`
      select removed, pending, ok from private.job_run_log
      where job = 'record_daily_metrics' order by id desc limit 1`;
    return row;
  }

  it("is scheduled at 06:00 UTC, 03:00 in Brasília, before cleanup_unactivated_users", async () => {
    const rows = await admin<{ jobname: string; schedule: string }[]>`
      select jobname, schedule from cron.job
      where jobname in ('record_daily_metrics', 'cleanup_unactivated_users') order by jobname`;
    expect(rows).toEqual([
      { jobname: "cleanup_unactivated_users", schedule: "30 6 * * *" },
      { jobname: "record_daily_metrics", schedule: "0 6 * * *" },
    ]);
  });

  it("records yesterday once, and a second run neither duplicates nor changes it (FR4.2)", async () => {
    await admin`delete from private.daily_metric
                where day = (now() at time zone 'America/Sao_Paulo')::date - 1`;
    const [first] = await admin<{ n: number }[]>`select private.record_daily_metrics() as n`;
    expect(first!.n).toBe(9);
    expect(await lastRun()).toEqual({ removed: 9, pending: 0, ok: true });
    const once = await yesterdayRows();
    expect(once).toHaveLength(9);

    // Something happens on yesterday's Brasília day after the first run: the row stays as it was.
    const late = await createAuthUser("adm-late");
    await admin`update auth.users
                set created_at = ((now() at time zone 'America/Sao_Paulo')::date - 1)::timestamp
                                 at time zone 'America/Sao_Paulo' + interval '1 hour'
                where id = ${late.id}`;
    const [second] = await admin<{ n: number }[]>`select private.record_daily_metrics() as n`;
    expect(second!.n).toBe(0);
    expect(await lastRun()).toEqual({ removed: 0, pending: 0, ok: true });
    expect(await yesterdayRows()).toEqual(once);
  });

  it("keeps only the day, the name and the count (NFR2)", async () => {
    const columns = await admin<{ column_name: string }[]>`
      select column_name from information_schema.columns
      where table_schema = 'private' and table_name = 'daily_metric' order by ordinal_position`;
    expect(columns.map((c) => c.column_name)).toEqual(["day", "metric", "value", "recorded_at"]);
  });

  it("a day without a recorded row comes back absent, never as zero (FR3.7, FR4.3)", async () => {
    const ana = await person("adm-gap");
    await makeAdmin(ana);
    await admin`insert into private.daily_metric (day, metric, value)
                values ((now() at time zone 'America/Sao_Paulo')::date - 3, 'signups', 4)
                on conflict (day, metric) do update set value = 4`;
    await admin`delete from private.daily_metric
                where day = (now() at time zone 'America/Sao_Paulo')::date - 5`;
    const series = await seriesAs(ana, 30);
    const rows = series.rows as { day: string; metric: string; value: number }[];
    const [dates] = await admin<{ d3: string; d5: string }[]>`
      select to_char((now() at time zone 'America/Sao_Paulo')::date - 3, 'YYYY-MM-DD') as d3,
             to_char((now() at time zone 'America/Sao_Paulo')::date - 5, 'YYYY-MM-DD') as d5`;
    const { d3, d5 } = dates!;
    expect(rows.find((r) => r.day === d3 && r.metric === "signups")?.value).toBe(4);
    expect(rows.filter((r) => r.day === d5)).toEqual([]);
    expect(series.last_recorded_at).not.toBeNull();
  });

  it("a failure is recorded with ok = false and writes no row", async () => {
    await admin
      .begin(async (tx) => {
        // Inside this transaction only: the series table refuses every insert.
        await tx`alter table private.daily_metric add constraint adm_test_refuse check (false) not valid`;
        await tx`delete from private.daily_metric
               where day = (now() at time zone 'America/Sao_Paulo')::date - 1`;
        const [row] = await tx<{ n: number }[]>`select private.record_daily_metrics() as n`;
        expect(row!.n).toBe(0);
        const [run] = await tx<{ ok: boolean }[]>`
        select ok from private.job_run_log where job = 'record_daily_metrics'
        order by id desc limit 1`;
        expect(run!.ok).toBe(false);
        throw new Error("rollback");
      })
      .catch((error: Error) => {
        if (error.message !== "rollback") throw error;
      });
  });
});

describe("performance with the reference volume (NFR3)", () => {
  const SLOW = 900_000;
  let volume: BalanceVolume | undefined;

  beforeAll(async () => {
    const measured = await createAuthUser("admvol", "Pessoa de Referência");
    volume = await arrangeBalanceVolume(admin, measured);
    await makeAdmin(volume.person);
  }, SLOW);

  afterAll(async () => {
    if (volume) await dropBalanceVolume(admin, volume);
  }, SLOW);

  it(
    "app.admin_overview answers in up to 1 s in 95% of the runs",
    async () => {
      const samples: number[] = [];
      for (let run = 0; run < 25; run += 1) {
        const started = performance.now();
        await overviewAs(volume!.person);
        if (run >= 5) samples.push(performance.now() - started);
      }
      const sorted = [...samples].sort((a, b) => a - b);
      const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]!;
      console.info(`admin_overview p95: ${p95.toFixed(1)} ms`);
      expect(p95).toBeLessThan(1_000);
    },
    SLOW,
  );

  it(
    "the daily job finishes in up to 30 s",
    async () => {
      await admin`delete from private.daily_metric
                where day = (now() at time zone 'America/Sao_Paulo')::date - 1`;
      const started = performance.now();
      await admin`select private.record_daily_metrics()`;
      expect(performance.now() - started).toBeLessThan(30_000);
    },
    SLOW,
  );
});
