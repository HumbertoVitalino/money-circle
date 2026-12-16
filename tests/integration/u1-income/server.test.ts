import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  handleChangeIncomeSource,
  handleCreateIncomeSource,
  handleDeleteIncomeSource,
  handleEndIncomeSource,
} from "@/app/(app)/perfil/rendimentos/income-source-handlers";
import { loadIncomeSources } from "@/app/_server/personal-income-use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U1 (F1–F5, NFR2.7, NFR14.3, BR5.1): the actions of Perfil > Rendimentos against
// the local Supabase. Another origin or no Origin is refused in each new action with no effect in
// the database; the four actions work through the person's transaction; another person's source
// is NOT_FOUND and stays as it was.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

const identityOf = (person: NamedPerson): Identity => ({
  personId: person.id,
  sessionId: person.sessionId,
  verifiedEmail: person.email,
  displayName: person.name,
});

const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: { origin, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity,
});

async function sourcesOf(personId: string) {
  return admin<{ id: string; name: string; end_month: string | null }[]>`
    select id, name, to_char(end_month, 'YYYY-MM') as end_month
    from app.income_source where person_id = ${personId} order by created_at`;
}

async function amountsOf(sourceId: string) {
  return admin<{ from_month: string; amount_cents: string }[]>`
    select to_char(from_month, 'YYYY-MM') as from_month, amount_cents::text
    from app.income_source_amount where source_id = ${sourceId} order by from_month`;
}

afterAll(async () => {
  await closeDatabase();
});

describe("another origin and a missing session (NFR14.3, NFR2.7)", () => {
  it("refuses each action of the sources from another origin or without Origin, with no effect", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    const identity = identityOf(ana);
    const month = await currentMonth(admin);
    const created = await handleCreateIncomeSource(
      { name: "Salário", defaultCents: 500_000, startMonth: shiftMonth(month, -2) },
      deps(identity),
    );
    if (!created.ok) throw new Error(`setup failed: ${created.message}`);
    const sourceId = created.value.sourceId;
    const before = { sources: await sourcesOf(ana.id), amounts: await amountsOf(sourceId) };

    for (const origin of ["https://evil.example", null]) {
      const answers = await Promise.all([
        handleCreateIncomeSource(
          { name: "Freela", defaultCents: 100_000, startMonth: month },
          deps(identity, origin),
        ),
        handleChangeIncomeSource({ sourceId, defaultCents: 900_000 }, deps(identity, origin)),
        handleEndIncomeSource({ sourceId, fromMonth: month }, deps(identity, origin)),
        handleDeleteIncomeSource({ sourceId }, deps(identity, origin)),
      ]);
      for (const answer of answers) expect(answer).toMatchObject({ ok: false, kind: "forbidden" });
    }
    const signedOut = await handleDeleteIncomeSource({ sourceId }, deps(null));
    expect(signedOut).toMatchObject({ ok: false, kind: "unauthenticated" });

    expect(await sourcesOf(ana.id)).toEqual(before.sources);
    expect(await amountsOf(sourceId)).toEqual(before.amounts);
  });
});

describe("the four actions through the person's transaction (F1–F5)", () => {
  it("creates, changes from this month, ends and deletes, and the screen reads it", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "b", "Bia");
    const identity = identityOf(bia);
    const month = await currentMonth(admin);
    const start = shiftMonth(month, -3);

    const created = await handleCreateIncomeSource(
      { name: " Salário ", defaultCents: 300_000, startMonth: start },
      deps(identity),
    );
    expect(created).toMatchObject({
      ok: true,
      value: { name: "Salário", startMonth: start, endMonth: null, currentDefaultCents: 300_000 },
    });
    const salario = created.ok ? created.value.sourceId : "";
    const freela = await handleCreateIncomeSource(
      { name: "Freela", defaultCents: 200_000, startMonth: month },
      deps(identity),
    );
    const freelaId = freela.ok ? freela.value.sourceId : "";

    // F2: the change is written from the current month on; the start month keeps its amount.
    expect(
      await handleChangeIncomeSource({ sourceId: salario, defaultCents: 350_000 }, deps(identity)),
    ).toMatchObject({ ok: true, value: { currentDefaultCents: 350_000 } });
    expect(await amountsOf(salario)).toEqual([
      { from_month: start, amount_cents: "300000" },
      { from_month: month, amount_cents: "350000" },
    ]);

    // F5 and R3: the total of the month is 350.000 + 200.000 cents.
    const screen = await loadIncomeSources(bia);
    expect(screen).toMatchObject({ ok: true, value: { month, monthTotalCents: 550_000 } });
    expect(screen.ok && screen.value.open.map((s) => s.name)).toEqual(["Salário", "Freela"]);

    // F3: ending "a partir de" this month keeps the source until the month before it.
    expect(
      await handleEndIncomeSource({ sourceId: salario, fromMonth: month }, deps(identity)),
    ).toEqual({ ok: true, value: undefined });
    expect((await sourcesOf(bia.id))[0]?.end_month).toBe(shiftMonth(month, -1));
    const afterEnd = await loadIncomeSources(bia);
    expect(afterEnd.ok && afterEnd.value.ended.map((s) => s.name)).toEqual(["Salário"]);
    expect(afterEnd.ok && afterEnd.value.monthTotalCents).toBe(200_000);
    // An ended source takes no new amount: the way is a new source.
    expect(
      await handleChangeIncomeSource({ sourceId: salario, defaultCents: 400_000 }, deps(identity)),
    ).toMatchObject({ ok: false, kind: "validation", reason: "incomeSource.ended" });

    // F4: the source and its amounts go together.
    expect(await handleDeleteIncomeSource({ sourceId: freelaId }, deps(identity))).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await amountsOf(freelaId)).toEqual([]);
    expect((await sourcesOf(bia.id)).map((s) => s.name)).toEqual(["Salário"]);
  });

  it("answers VALIDATION with the field reason and keeps nothing (AC1.1.3)", async () => {
    const caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
    const identity = identityOf(caio);
    const month = await currentMonth(admin);
    const cases = [
      [{ name: "", defaultCents: 100, startMonth: month }, "incomeSource.name"],
      [{ name: "Salário", defaultCents: 0, startMonth: month }, "incomeSource.amount"],
      [{ name: "Salário", defaultCents: 1_000_000_000, startMonth: month }, "incomeSource.amount"],
      [{ name: "Salário", defaultCents: 100, startMonth: "1999-12" }, "incomeSource.startMonth"],
      [
        { name: "Salário", defaultCents: 100, startMonth: shiftMonth(month, 1) },
        "incomeSource.startMonth",
      ],
    ] as const;
    for (const [input, reason] of cases) {
      expect(await handleCreateIncomeSource(input, deps(identity))).toMatchObject({
        ok: false,
        kind: "validation",
        reason,
      });
    }
    expect(await sourcesOf(caio.id)).toEqual([]);
  });

  it("answers NOT_FOUND for another person's source and changes nothing (BR5.1)", async () => {
    const dora = await arrangeNamedPerson(appServer, admin, "d", "Dora");
    const edu = await arrangeNamedPerson(appServer, admin, "e", "Edu");
    const month = await currentMonth(admin);
    const created = await handleCreateIncomeSource(
      { name: "Salário", defaultCents: 500_000, startMonth: month },
      deps(identityOf(dora)),
    );
    const sourceId = created.ok ? created.value.sourceId : "";
    const before = { sources: await sourcesOf(dora.id), amounts: await amountsOf(sourceId) };
    const asEdu = deps(identityOf(edu));
    for (const answer of [
      await handleChangeIncomeSource({ sourceId, defaultCents: 1 }, asEdu),
      await handleEndIncomeSource({ sourceId, fromMonth: shiftMonth(month, 1) }, asEdu),
      await handleDeleteIncomeSource({ sourceId }, asEdu),
    ]) {
      expect(answer).toMatchObject({
        ok: false,
        kind: "not_found",
        message: "Esta fonte não existe mais.",
      });
    }
    expect(await sourcesOf(dora.id)).toEqual(before.sources);
    expect(await amountsOf(sourceId)).toEqual(before.amounts);
    const eduScreen = await loadIncomeSources(edu);
    expect(eduScreen).toMatchObject({
      ok: true,
      value: { open: [], ended: [], monthTotalCents: 0 },
    });
  });
});
