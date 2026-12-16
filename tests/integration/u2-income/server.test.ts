import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  handleAddOneOff,
  handleClearAdjustment,
  handleCreateIncomeSource,
  handleRemoveOneOff,
  handleSaveMonthIncome,
} from "@/app/(app)/perfil/rendimentos/income-source-handlers";
import { entriesMonthOf, loadMonthEntries } from "@/app/_server/personal-income-use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { incomeRowsOf } from "../support/income-adjustments";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U2 (F1–F5, NFR2.12, NFR14.3, BR4.1, BR5.1): the new actions of Perfil >
// Rendimentos against the local Supabase. Another origin or no Origin is refused in each one with
// no effect in the database; the save of R4, "Voltar ao padrão" and the one-off incomes work
// through the person's transaction; another person's source or one-off income is NOT_FOUND and
// stays as it was; the page reads the month of `?mes` and the Divisões it changes.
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

/** Every adjustment and one-off income of the person, as the migration owner reads them. */
async function snapshotOf(personId: string) {
  const adjustments = await admin<{ source_id: string; month: string; amount_cents: string }[]>`
    select j.source_id, to_char(j.month, 'YYYY-MM') as month, j.amount_cents::text
    from app.income_source_adjustment j join app.income_source s on s.id = j.source_id
    where s.person_id = ${personId} order by j.source_id, j.month`;
  const oneOffs = await admin<{ id: string; amount_cents: string }[]>`
    select id, amount_cents::text from app.income_one_off
    where person_id = ${personId} order by id`;
  return { counts: await incomeRowsOf(admin, personId), adjustments, oneOffs };
}

async function arrangeSource(person: NamedPerson, startMonth: string): Promise<string> {
  const created = await handleCreateIncomeSource(
    { name: "Salário", defaultCents: 500_000, startMonth },
    deps(identityOf(person)),
  );
  if (!created.ok) throw new Error(`setup failed: ${created.message}`);
  return created.value.sourceId;
}

afterAll(async () => {
  await closeDatabase();
});

describe("another origin and a missing session (NFR14.3, NFR2.12)", () => {
  it("refuses each new action from another origin or without Origin, with no effect", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    const identity = identityOf(ana);
    const month = await currentMonth(admin);
    const sourceId = await arrangeSource(ana, shiftMonth(month, -2));
    const adjusted = shiftMonth(month, -1);
    expect(
      await handleSaveMonthIncome(
        { month: adjusted, lines: [{ sourceId, amountCents: 10_000 }] },
        deps(identity),
      ),
    ).toMatchObject({ ok: true });
    const added = await handleAddOneOff(
      {
        receivedOn: `${month}-01`,
        amountCents: 1_000,
        description: "Venda",
        idempotencyKey: randomUUID(),
      },
      deps(identity),
    );
    if (!added.ok) throw new Error(`setup failed: ${added.message}`);
    const before = await snapshotOf(ana.id);

    for (const origin of ["https://evil.example", null]) {
      const answers = await Promise.all([
        handleSaveMonthIncome(
          { month, lines: [{ sourceId, amountCents: 99_000 }] },
          deps(identity, origin),
        ),
        handleClearAdjustment({ sourceId, month: adjusted }, deps(identity, origin)),
        handleAddOneOff(
          {
            receivedOn: `${month}-01`,
            amountCents: 2_000,
            description: "Outra",
            idempotencyKey: randomUUID(),
          },
          deps(identity, origin),
        ),
        handleRemoveOneOff({ oneOffId: added.value.oneOffId }, deps(identity, origin)),
      ]);
      for (const answer of answers) expect(answer).toMatchObject({ ok: false, kind: "forbidden" });
    }
    expect(await handleRemoveOneOff({ oneOffId: added.value.oneOffId }, deps(null))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });

    expect(await snapshotOf(ana.id)).toEqual(before);
  });
});

describe("the new actions through the person's transaction (F1–F5)", () => {
  it("saves R4 all or nothing, goes back to the default, adds once and removes, and R4 reads it", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "b", "Bia");
    const identity = identityOf(bia);
    const month = await currentMonth(admin);
    const salario = await arrangeSource(bia, shiftMonth(month, -3));
    const freela = await arrangeSource(bia, shiftMonth(month, -3));

    // An invalid second line writes nothing and names its line (BR1.8).
    expect(
      await handleSaveMonthIncome(
        {
          month,
          lines: [
            { sourceId: salario, amountCents: 0 },
            { sourceId: freela, amountCents: 1_000_000_000 },
          ],
        },
        deps(identity),
      ),
    ).toMatchObject({ ok: false, kind: "validation", reason: "adjustment.amount", line: 1 });
    expect((await incomeRowsOf(admin, bia.id)).adjustments).toBe(0);

    expect(
      await handleSaveMonthIncome(
        {
          month,
          lines: [
            { sourceId: salario, amountCents: 0 },
            { sourceId: freela, amountCents: 120_000 },
          ],
        },
        deps(identity),
      ),
    ).toEqual({ ok: true, value: undefined });
    const key = randomUUID();
    const oneOff = {
      receivedOn: `${month}-01`,
      amountCents: 30_000,
      description: " Venda da bicicleta ",
      idempotencyKey: key,
    };
    const added = await handleAddOneOff(oneOff, deps(identity));
    expect(added).toMatchObject({ ok: true, value: { description: "Venda da bicicleta" } });
    // The same key answers the same row (BR2.4).
    expect(await handleAddOneOff(oneOff, deps(identity))).toEqual(added);

    const read = await loadMonthEntries(bia, month);
    expect(read).toMatchObject({
      ok: true,
      value: {
        month,
        splits: [],
        income: { splitIncomeCents: 120_000, totalIncomeCents: 150_000 },
      },
    });
    expect(read.ok && read.value.income.oneOffs).toHaveLength(1);

    expect(await handleClearAdjustment({ sourceId: salario, month }, deps(identity))).toMatchObject(
      { ok: true },
    );
    const oneOffId = added.ok ? added.value.oneOffId : "";
    expect(await handleRemoveOneOff({ oneOffId }, deps(identity))).toMatchObject({ ok: true });
    const after = await loadMonthEntries(bia, month);
    expect(after).toMatchObject({
      ok: true,
      value: { income: { splitIncomeCents: 620_000, totalIncomeCents: 620_000, oneOffs: [] } },
    });
  });

  it("answers another person's source and one-off income as NOT_FOUND, leaving them as they were", async () => {
    const caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
    const duda = await arrangeNamedPerson(appServer, admin, "d", "Duda");
    const month = await currentMonth(admin);
    const hers = await arrangeSource(duda, shiftMonth(month, -1));
    const added = await handleAddOneOff(
      {
        receivedOn: `${month}-01`,
        amountCents: 5_000,
        description: "Dela",
        idempotencyKey: randomUUID(),
      },
      deps(identityOf(duda)),
    );
    if (!added.ok) throw new Error(`setup failed: ${added.message}`);
    const before = await snapshotOf(duda.id);

    const caioDeps = () => deps(identityOf(caio));
    expect(
      await handleSaveMonthIncome(
        { month, lines: [{ sourceId: hers, amountCents: 1 }] },
        caioDeps(),
      ),
    ).toMatchObject({ ok: false, kind: "not_found", line: 0 });
    expect(await handleClearAdjustment({ sourceId: hers, month }, caioDeps())).toMatchObject({
      ok: false,
      kind: "not_found",
    });
    expect(await handleRemoveOneOff({ oneOffId: added.value.oneOffId }, caioDeps())).toMatchObject({
      ok: false,
      kind: "not_found",
      message: "Esta entrada não existe mais.",
    });

    expect(await snapshotOf(duda.id)).toEqual(before);
  });
});

describe("the month of the section (BR5.1)", () => {
  it("reads ?mes from 2000-01 to the current month; anything else is the current month", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    expect(entriesMonthOf("2026-11", now)).toBe("2026-11");
    expect(entriesMonthOf("2000-01", now)).toBe("2000-01");
    for (const raw of ["2027-01", "1999-12", "2026-13", "dezembro", ["2026-11"], undefined]) {
      expect(entriesMonthOf(raw, now)).toBe("2026-12");
    }
  });
});
