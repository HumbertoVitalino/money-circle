import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleAddOneOff,
  handleClearAdjustment,
  handleCreateIncomeSource,
  handleRemoveOneOff,
  handleSaveMonthIncome,
} from "@/app/(app)/perfil/rendimentos/income-source-handlers";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U2 (AC7.1.4, BR4.2, NFR7.9, NFR7.10): the save of R4, "Voltar ao padrão" and
// adding and removing a one-off income through the real handlers against the local Supabase write
// only the four codes (income_source.adjust, income_source.clear_adjustment, income_one_off.add,
// income_one_off.remove) and the outcome in the logs and in the metrics: never a value, a month, a
// source name, a description nor an identifier, and never "unknown".
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const SOURCE_NAME = "Salário da Lia na padaria";
const DESCRIPTION = "Venda do sofá da Lia";
const ADJUSTED_CENTS = 612_347;
const ONE_OFF_CENTS = 48_219;
const AMOUNT_TEXTS = ["612347", "6.123,47", "6123,47", "48219", "482,19"];
const CODES = [
  "income_source.adjust",
  "income_source.clear_adjustment",
  "income_one_off.add",
  "income_one_off.remove",
];

const identityOf = (person: NamedPerson): Identity => ({
  personId: person.id,
  sessionId: person.sessionId,
  verifiedEmail: person.email,
  displayName: person.name,
});

const deps = (identity: Identity) => ({
  meta: { origin: ORIGIN, address: `test-${randomUUID()}`, correlationId: randomUUID() },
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

describe("logs and metrics of the entries of the month (AC7.1.4, BR4.2)", () => {
  it("write only the four codes and the outcome, with no value, month, name, description nor id", async () => {
    const lia = await arrangeNamedPerson(appServer, admin, "l", "Lia");
    const identity = identityOf(lia);
    const month = await currentMonth(admin);
    const adjusted = shiftMonth(month, -1);

    const created = await handleCreateIncomeSource(
      { name: SOURCE_NAME, defaultCents: 500_000, startMonth: shiftMonth(month, -3) },
      deps(identity),
    );
    if (!created.ok) throw new Error(`setup failed: ${created.message}`);
    const sourceId = created.value.sourceId;
    lines = [];

    expect(
      await handleSaveMonthIncome(
        { month: adjusted, lines: [{ sourceId, amountCents: ADJUSTED_CENTS }] },
        deps(identity),
      ),
    ).toEqual({ ok: true, value: undefined });
    expect(
      await handleClearAdjustment({ sourceId, month: adjusted }, deps(identity)),
    ).toMatchObject({ ok: true });
    const key = randomUUID();
    const added = await handleAddOneOff(
      {
        receivedOn: `${adjusted}-15`,
        amountCents: ONE_OFF_CENTS,
        description: DESCRIPTION,
        idempotencyKey: key,
      },
      deps(identity),
    );
    expect(added).toMatchObject({ ok: true, value: { description: DESCRIPTION } });
    const oneOffId = added.ok ? added.value.oneOffId : "";
    expect(await handleRemoveOneOff({ oneOffId }, deps(identity))).toMatchObject({ ok: true });
    // A failure is logged with its outcome only.
    expect(await handleRemoveOneOff({ oneOffId }, deps(identity))).toMatchObject({
      ok: false,
      kind: "not_found",
    });

    const logged = lines.filter((line) => line.startsWith("{"));
    const entries = logged.map((line) => JSON.parse(line) as { route: string; outcome: string });
    expect(entries.map((e) => e.route)).toEqual(expect.arrayContaining(CODES));
    expect(entries.map((e) => e.route)).not.toContain("unknown");
    expect(entries).toContainEqual(
      expect.objectContaining({ route: "income_one_off.remove", outcome: "NOT_FOUND" }),
    );
    const secrets = [
      ...AMOUNT_TEXTS,
      SOURCE_NAME,
      DESCRIPTION,
      "Lia",
      adjusted,
      `${adjusted}-15`,
      sourceId,
      oneOffId,
      key,
      lia.id,
      lia.email,
    ];
    for (const line of logged) {
      for (const secret of secrets) expect(line).not.toContain(secret);
    }

    // The metric keeps only the code, the outcome and the duration (written after the answer).
    await vi.waitFor(async () => {
      const metrics = await admin<{ route: string }[]>`
        select distinct route from private.request_metric
        where route like 'income_source.%' or route like 'income_one_off.%'`;
      expect(metrics.map((m) => m.route)).toEqual(expect.arrayContaining(CODES));
    });
    const rows = await admin`
      select to_jsonb(m)::text as row from private.request_metric m
      where route like 'income_source.adjust' or route like 'income_source.clear_adjustment'
         or route like 'income_one_off.%'`;
    for (const { row } of rows) {
      for (const secret of secrets) expect(row as string).not.toContain(secret);
    }
  });
});
