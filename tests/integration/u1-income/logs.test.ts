import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleChangeIncomeSource,
  handleCreateIncomeSource,
} from "@/app/(app)/perfil/rendimentos/income-source-handlers";
import { handleGiveConsent } from "@/app/(app)/split-handlers";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";

// Intent 261206, U1 (AC7.1.4, BR5.3, NFR7.3, NFR7.4): creating and changing a source and giving
// the consent through the real handlers against the local Supabase write only the codes
// (income_source.create, income_source.change, split.consent) in the logs and in the metrics:
// never the name of the source, the amount, a name of a person or an identifier.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const SOURCE_NAME = "Salário da Lia na padaria";
const FIRST_CENTS = 734_219;
const SECOND_CENTS = 845_331;
const AMOUNT_TEXTS = ["734219", "7.342,19", "7342,19", "845331", "8.453,31", "8453,31"];

const identityOf = (member: SplitMember): Identity => ({
  personId: member.person.id,
  sessionId: member.person.sessionId,
  verifiedEmail: member.person.email,
  displayName: member.person.name,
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

describe("logs and metrics of the profile income (AC7.1.4)", () => {
  it("write only the codes of create, change and consent, with no id, value nor name", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Lia", "Otto"]);
    const lia = casa.members[0]!;
    const identity = identityOf(lia);
    const month = await currentMonth(admin);

    const created = await handleCreateIncomeSource(
      { name: SOURCE_NAME, defaultCents: FIRST_CENTS, startMonth: month },
      deps(identity),
    );
    expect(created).toMatchObject({ ok: true, value: { currentDefaultCents: FIRST_CENTS } });
    const sourceId = created.ok ? created.value.sourceId : "";
    expect(
      await handleChangeIncomeSource({ sourceId, defaultCents: SECOND_CENTS }, deps(identity)),
    ).toMatchObject({ ok: true, value: { currentDefaultCents: SECOND_CENTS } });
    expect(
      await handleGiveConsent({ organizerId: casa.organizerId }, deps(identity)),
    ).toMatchObject({ ok: true });

    const logged = lines.filter((line) => line.startsWith("{"));
    const routes = logged.map((line) => (JSON.parse(line) as { route: string }).route);
    expect(routes).toEqual(
      expect.arrayContaining(["income_source.create", "income_source.change", "split.consent"]),
    );
    expect(routes).not.toContain("unknown");
    const secrets = [
      ...AMOUNT_TEXTS,
      SOURCE_NAME,
      "Salário",
      "Lia",
      sourceId,
      lia.person.id,
      lia.membershipId,
      casa.organizerId,
      lia.person.email,
    ];
    for (const line of logged) {
      for (const secret of secrets) expect(line).not.toContain(secret);
    }

    // The metric keeps only the code, the outcome and the duration (written after the answer).
    await vi.waitFor(async () => {
      const metrics = await admin<{ route: string }[]>`
        select distinct route from private.request_metric
        where route like 'income_source.%' or route = 'split.consent'`;
      expect(metrics.map((m) => m.route)).toEqual(
        expect.arrayContaining(["income_source.create", "income_source.change", "split.consent"]),
      );
    });
    const rows = await admin`
      select to_jsonb(m)::text as row from private.request_metric m
      where route like 'income_source.%' or route = 'split.consent'`;
    for (const { row } of rows) {
      for (const secret of secrets) expect(row as string).not.toContain(secret);
    }
  });
});
