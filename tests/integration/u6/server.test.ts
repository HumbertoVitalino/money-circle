import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRecordTransaction } from "@/app/(app)/app-handlers";
import { handleChangeOwnership } from "@/app/(app)/ledger-handlers";
import {
  handleChooseVisibility,
  handleGiveConsent,
  handleSplitMonth,
  handleWithdrawConsent,
} from "@/app/(app)/split-handlers";
import { loadSplitPage } from "@/app/_server/income-split-use-cases";
import { switchOrganizerFor } from "@/app/_server/organizer-use-cases";
import { loadHomeFor } from "@/app/_server/overview-use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { proxy } from "@/proxy";
import { adminSql, appServerSql } from "../support/db";
import { addSource, arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// NFR7.13, NFR7.14, NFR14.7, BR20.12: the U6 server side against the local Supabase: another
// origin and a missing session in each action of the Divisão, an invalid input, every answer of
// the Divisão and of the list searched for the hidden income with 2 and 3 members, and the logs
// and metrics with only the codes, never an income, a proportion, a share or a name. Since intent
// 261206 (U1) the income is the person's profile income and the Divisão only takes the consent
// (split.consent); income.save is gone.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const HIDDEN = 612_345;
const HIDDEN_TEXTS = ["612345", "6.123,45", "6123,45"];

const identityOf = (member: SplitMember): Identity => ({
  personId: member.person.id,
  sessionId: member.person.sessionId,
  verifiedEmail: member.person.email,
  displayName: member.person.name,
});

const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: { origin, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity,
});

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  const write = process.stdout.write.bind(process.stdout);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk, ...rest) => {
    lines.push(String(chunk));
    return write(chunk, ...(rest as []));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await closeDatabase();
});

/**
 * Casa where the first member hides her profile income HIDDEN ("só a proporção") and every other
 * member shows hers; everyone gave the consent through the action.
 */
async function casaWithHiddenIncome(names: string[]) {
  const casa = await arrangeSplitCasa(appServer, admin, names);
  const month = await currentMonth(admin);
  for (const [index, member] of casa.members.entries()) {
    await addSource(appServer, member, {
      startMonth: month,
      amountCents: index === 0 ? HIDDEN : 300_000 + index,
    });
    const consent = await handleGiveConsent(
      { organizerId: casa.organizerId },
      deps(identityOf(member)),
    );
    if (!consent.ok) throw new Error(`setup failed: ${consent.message}`);
    if (index > 0) {
      const shown = await handleChooseVisibility(
        { organizerId: casa.organizerId, visibility: "amount" },
        deps(identityOf(member)),
      );
      if (!shown.ok) throw new Error(`setup failed: ${shown.message}`);
    }
    await switchOrganizerFor(member.person, { organizerId: casa.organizerId });
  }
  return { casa, month };
}

function expectNoHiddenIncome(label: string, value: unknown) {
  const text = JSON.stringify(value);
  for (const secret of HIDDEN_TEXTS) expect(text, label).not.toContain(secret);
}

describe("another origin, a missing session and an invalid input (NFR14.7)", () => {
  it("refuses each new action from another origin or without Origin, with no effect", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const ana = identityOf(casa.members[0]!);
    const month = await currentMonth(admin);
    for (const origin of ["https://evil.example", null]) {
      const actions = [
        handleGiveConsent({ organizerId: casa.organizerId }, deps(ana, origin)),
        handleChooseVisibility(
          { organizerId: casa.organizerId, visibility: "amount" },
          deps(ana, origin),
        ),
        handleWithdrawConsent({ organizerId: casa.organizerId }, deps(ana, origin)),
        handleSplitMonth({ organizerId: casa.organizerId, month }, deps(ana, origin)),
        handleChangeOwnership(
          {
            organizerId: casa.organizerId,
            transactionId: randomUUID(),
            ownership: { ownership: "author", ownerMembershipId: null },
          },
          deps(ana, origin),
        ),
      ];
      for (const answer of await Promise.all(actions)) {
        expect(answer).toMatchObject({ ok: false, kind: "forbidden" });
      }
    }
    expect(
      await admin`select 1 from app.income_sharing_settings where organizer_id = ${casa.organizerId}`,
    ).toHaveLength(0);
    const response = await proxy(
      new NextRequest(`${ORIGIN}/divisao`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(response.status).toBe(403);
  });

  it("answers unauthenticated without a session and a validation without a valid input", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const ana = identityOf(casa.members[0]!);
    const month = await currentMonth(admin);
    expect(await handleGiveConsent({ organizerId: casa.organizerId }, deps(null))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    for (const input of [{}, { organizerId: "Casa" }]) {
      expect(await handleGiveConsent(input, deps(ana))).toMatchObject({
        ok: false,
        kind: "validation",
        reason: "input",
      });
    }
    for (const input of [
      { organizerId: casa.organizerId, visibility: "everyone" },
      { organizerId: casa.organizerId, month: "2026-13" },
    ]) {
      const answer =
        "visibility" in input
          ? await handleChooseVisibility(input, deps(ana))
          : await handleSplitMonth(input, deps(ana));
      expect(answer).toMatchObject({ ok: false, kind: "validation", reason: "input" });
    }
    expect(
      await handleSplitMonth(
        { organizerId: casa.organizerId, month: shiftMonth(month, 1) },
        deps(ana),
      ),
    ).toMatchObject({ ok: false, kind: "validation", reason: "income.futureMonth" });
    // The consent once: giving it again creates nothing.
    expect(await handleGiveConsent({ organizerId: casa.organizerId }, deps(ana))).toEqual({
      ok: true,
      value: { created: true },
    });
    expect(await handleGiveConsent({ organizerId: casa.organizerId }, deps(ana))).toEqual({
      ok: true,
      value: { created: false },
    });
  });
});

describe("the hidden income never leaves the server (NFR7.13, BR20.12)", () => {
  it.each([[["Ana", "Rafa"]], [["Ana", "Rafa", "Sol"]]])(
    "with %j, no answer of the Divisão or of the list carries it",
    async (names) => {
      const { casa, month } = await casaWithHiddenIncome(names);
      const expense = await handleRecordTransaction(
        {
          organizerId: casa.organizerId,
          amountCents: 100_001,
          categoryId: casa.categoryId,
          idempotencyKey: randomUUID(),
        },
        deps(identityOf(casa.members[1]!)),
      );
      expect(expense).toMatchObject({ ok: true, value: { ownership: { ownership: "split" } } });

      for (const other of casa.members.slice(1)) {
        const identity = identityOf(other);
        const page = await loadSplitPage(identity, {}, { correlationId: randomUUID() });
        expect(page.ok && page.value.view.status).toBe("complete");
        expectNoHiddenIncome("page", page);
        for (const target of [month, shiftMonth(month, -1)]) {
          expectNoHiddenIncome(
            `month ${target}`,
            await handleSplitMonth(
              { organizerId: casa.organizerId, month: target },
              deps(identity),
            ),
          );
        }
        expectNoHiddenIncome(
          "home",
          await loadHomeFor(identity, {}, { correlationId: randomUUID() }),
        );
        expectNoHiddenIncome(
          "ownership",
          expense.ok
            ? await handleChangeOwnership(
                {
                  organizerId: casa.organizerId,
                  transactionId: expense.value.transactionId,
                  ownership: { ownership: "split", ownerMembershipId: null },
                },
                deps(identity),
              )
            : null,
        );
        expectNoHiddenIncome(
          "visibility",
          await handleChooseVisibility(
            { organizerId: casa.organizerId, visibility: "amount" },
            deps(identity),
          ),
        );
      }
      // The owner herself sees her own income in her Divisão.
      const own = await loadSplitPage(casa.members[0]!.person, {}, { correlationId: randomUUID() });
      expect(own.ok && own.value.view.me.incomeCents).toBe(HIDDEN);
    },
  );
});

describe("logs and metrics without data (NFR7.14, NFR13.13)", () => {
  it("writes only the codes, never an income, a proportion, a share or a name", async () => {
    const { casa, month } = await casaWithHiddenIncome(["Ana", "Rafa"]);
    const rafa = identityOf(casa.members[1]!);
    await handleSplitMonth({ organizerId: casa.organizerId, month }, deps(rafa));
    await handleChooseVisibility(
      { organizerId: casa.organizerId, visibility: "proportion" },
      deps(rafa),
    );
    await handleWithdrawConsent({ organizerId: casa.organizerId }, deps(rafa));

    const logged = lines.filter((line) => line.startsWith("{"));
    const routes = logged.map((line) => (JSON.parse(line) as { route: string }).route);
    for (const code of [
      "split.consent",
      "split.view",
      "income.visibility",
      "income.consent_withdraw",
      "split.freeze",
    ]) {
      expect(routes, code).toContain(code);
    }
    expect(routes).not.toContain("unknown");
    for (const line of logged) {
      for (const secret of [...HIDDEN_TEXTS, "300001", "Ana", "Rafa", casa.organizerId]) {
        expect(line).not.toContain(secret);
      }
    }
    // The metric keeps only the code, the outcome and the duration (written after the answer).
    await new Promise((resolve) => setTimeout(resolve, 500));
    const metrics = await admin<{ route: string; outcome: string }[]>`
      select distinct route, outcome from private.request_metric
      where route like 'split.%' or route like 'income.%'`;
    expect(metrics.map((m) => m.route)).toEqual(
      expect.arrayContaining(["split.view", "split.consent", "income.visibility"]),
    );
    expect(metrics.map((m) => m.route)).not.toContain("income.save");
    for (const metric of metrics) expect(metric.route).toMatch(/^(split|income)\.[a-z_]+$/);
  });

  it("the success-metric query of the operation answers only a number (NFR13.14, BR20.14)", async () => {
    const [row] = await admin.unsafe(SUCCESS_METRIC_QUERY);
    expect(Object.keys(row!)).toEqual(["organizers"]);
    expect(Number.isInteger(Number(row!.organizers))).toBe(true);
  });
});

/**
 * The query of docs/operacao/observabilidade.md (BR20.14), run by the migration owner. Since
 * intent 261206 (U1) a member is ready in a month with the consent and a profile source in force
 * in that month (every amount is above zero).
 */
const SUCCESS_METRIC_QUERY = `
with members as (
  select organizer_id, count(*) as active
  from app.membership where status = 'active' group by organizer_id
), totals as (
  select t.organizer_id, to_char(t.occurred_on, 'YYYY-MM') as month, sum(t.amount_cents) as split
  from app.transaction t
  where t.kind = 'expense' and t.ownership = 'split'
  group by t.organizer_id, to_char(t.occurred_on, 'YYYY-MM')
), ready as (
  select t.organizer_id, t.month, count(*) as ready
  from totals t
  join app.membership m on m.organizer_id = t.organizer_id and m.status = 'active'
  join app.income_sharing_settings st on st.membership_id = m.id
  where exists (
    select 1 from app.income_source s
    where s.person_id = m.person_id
      and s.start_month <= to_date(t.month || '-01', 'YYYY-MM-DD')
      and (s.end_month is null or s.end_month >= to_date(t.month || '-01', 'YYYY-MM-DD'))
  )
  group by t.organizer_id, t.month
), closed as (
  select s.organizer_id, s.month from app.split_snapshot s
  union
  select r.organizer_id, r.month
  from ready r
  join members mb on mb.organizer_id = r.organizer_id and mb.active >= 2 and r.ready = mb.active
  join totals t on t.organizer_id = r.organizer_id and t.month = r.month and t.split > 0
)
select count(distinct c.organizer_id)::int as organizers
from closed c
join closed n
  on n.organizer_id = c.organizer_id
 and to_date(n.month || '-01', 'YYYY-MM-DD') = to_date(c.month || '-01', 'YYYY-MM-DD') + interval '1 month'`;
