import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleDeferWelcome, handleSetStartingWealth } from "@/app/(app)/balance-handlers";
import { handleCreateIncomeSource } from "@/app/(app)/perfil/rendimentos/income-source-handlers";
import { guidedStepsOpenFor } from "@/app/_server/onboarding-use-cases";
import {
  loadBalanceBlock,
  loadCategoriesBlock,
  loadMonthExpensesFor,
  loadOrganizersBlock,
  loadOrganizerTopFor,
  loadPendingBlock,
  loadPendingFor,
} from "@/app/_server/personal-balance-use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { arrangeOwned } from "../support/balance";
import { adminSql, appServerSql } from "../support/db";
import { arrangeSplitCasa, giveConsent, type SplitMember } from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U4 (F1 to F9; BR1.1, BR2.1, BR2.3, BR8.3; NFR7.18, NFR14.3): the actions and the
// reads of the screens against the local Supabase, through the person's real transaction. Another
// origin changes nothing; the starting wealth is written once with its start month and then only
// its value; "Fazer depois" is written once; the guided steps open only without source, shared
// organizer and mark (intent 261220, FR1.1: a starting wealth alone no longer closes them); the blocks of the panel, the Pendências and the top of the organizer read what
// the database holds; every line carries its code and outcome, never a value.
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

function logged(route: string): Record<string, unknown>[] {
  return lines
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((line) => line.route === route);
}

async function wealthOf(personId: string) {
  return admin<{ amount: string; start: string }[]>`
    select amount_cents::text as amount, to_char(start_month, 'YYYY-MM') as start
    from app.starting_wealth where person_id = ${personId}`;
}

describe("the starting wealth and the welcome (F2, F3; BR1.1, BR1.2, BR2.3)", () => {
  it("refuses another origin and a missing session with no effect (NFR14.3)", async () => {
    const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    for (const origin of ["https://evil.example", null]) {
      expect(
        await handleSetStartingWealth({ amountCents: 100 }, deps(identityOf(ana), origin)),
      ).toMatchObject({ ok: false, kind: "forbidden" });
      expect(await handleDeferWelcome(deps(identityOf(ana), origin))).toMatchObject({
        ok: false,
        kind: "forbidden",
      });
    }
    expect(await handleSetStartingWealth({ amountCents: 100 }, deps(null))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    expect(await wealthOf(ana.id)).toEqual([]);
    expect(await guidedStepsOpenFor(identityOf(ana))).toBe(true);
  });

  it("writes the start month once and then only the value, logging `created` and never the value", async () => {
    const bia = await arrangeNamedPerson(appServer, admin, "b", "Bia");
    const month = await currentMonth(admin);
    expect(
      await handleSetStartingWealth({ amountCents: 123_456_78 }, deps(identityOf(bia))),
    ).toMatchObject({ ok: true, value: { startMonth: month, created: true } });
    expect(await handleSetStartingWealth({ amountCents: 0 }, deps(identityOf(bia)))).toMatchObject({
      ok: true,
      value: { amountCents: 0, startMonth: month, created: false },
    });
    expect(await wealthOf(bia.id)).toEqual([{ amount: "0", start: month }]);
    expect(await handleSetStartingWealth({ amountCents: -5 }, deps(identityOf(bia)))).toMatchObject(
      { ok: false, kind: "validation" },
    );
    expect(logged("starting_wealth.set").map((l) => [l.outcome, l.created])).toEqual([
      ["ok", true],
      ["ok", false],
      ["VALIDATION", undefined],
    ]);
    expect(lines.join("")).not.toContain("12345678");
    // Intent 261220 (FR1.1): the starting wealth is not one of the steps, so she still sees them.
    expect(await guidedStepsOpenFor(identityOf(bia))).toBe(true);
  });

  it("the guided steps: open only without source, shared organizer and mark (261220 FR1.1)", async () => {
    const caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
    expect(await guidedStepsOpenFor(identityOf(caio))).toBe(true);
    expect(await handleDeferWelcome(deps(identityOf(caio)))).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await handleDeferWelcome(deps(identityOf(caio)))).toMatchObject({ ok: true });
    expect(await guidedStepsOpenFor(identityOf(caio))).toBe(false);
    expect(logged("welcome.defer").map((l) => l.outcome)).toEqual(["ok", "ok"]);

    const duda = await arrangeNamedPerson(appServer, admin, "d", "Duda");
    const month = await currentMonth(admin);
    const created = await handleCreateIncomeSource(
      { name: "Salário", defaultCents: 500_000, startMonth: shiftMonth(month, -1) },
      deps(identityOf(duda)),
    );
    expect(created).toMatchObject({ ok: true });
    expect(await guidedStepsOpenFor(identityOf(duda))).toBe(false);
  });
});

describe("the blocks of the panel, the Pendências and the top (F4 to F9)", () => {
  it("reads the balance, the organizers, the categories, the expenses and the Pendências", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Eva", "Fabi"]);
    const [eva, fabi] = casa.members as [SplitMember, SplitMember];
    const month = await currentMonth(admin);
    const evaId = identityOf(eva.person);

    // Without a source and a starting wealth: [Começar]; with a source: [Informar] (BR2.4).
    expect(await loadBalanceBlock(evaId, month)).toEqual({ ok: true, value: { state: "start" } });
    await handleCreateIncomeSource(
      { name: "Salário", defaultCents: 300_000, startMonth: month },
      deps(evaId),
    );
    expect(await loadBalanceBlock(evaId, month)).toEqual({ ok: true, value: { state: "wealth" } });
    await handleSetStartingWealth({ amountCents: 100_000 }, deps(evaId));
    // Before the start month (BR1.3).
    expect(await loadBalanceBlock(evaId, shiftMonth(month, -1))).toEqual({
      ok: true,
      value: { state: "before-start", startMonth: month },
    });

    // Fabi has no income and did not consent: the split waits for her (partial, BR4.3).
    await giveConsent(appServer, casa, eva);
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 40_000,
      author: eva,
      ownership: "split",
    });
    await arrangeOwned(admin, casa, {
      month,
      amountCents: 5_000,
      author: fabi,
      ownership: "member",
      owner: eva,
      status: "pending",
    });
    // Her part: only the R$ 50,00 of her Pessoal (written with the personal space); the split
    // waits and the pending expense counts zero until she confirms it.
    const balance = await loadBalanceBlock(evaId, month);
    expect(balance).toMatchObject({
      ok: true,
      value: {
        state: "balance",
        startMonth: month,
        balance: { openingCents: 100_000, incomeCents: 300_000, myExpensesCents: 5_000 },
      },
    });
    expect(
      balance.ok && balance.value.state === "balance" && balance.value.balance.partial,
    ).toEqual([{ organizerId: casa.organizerId, month, reason: "split-waiting" }]);

    const organizers = await loadOrganizersBlock(evaId, month);
    expect(organizers).toMatchObject({ ok: true, value: { totalCents: 5_000 } });
    expect(
      organizers.ok && organizers.value.rows.find((r) => r.organizerId === casa.organizerId),
    ).toMatchObject({ name: "Casa", kind: "shared", myShareCents: 0, partial: true });
    expect(await loadCategoriesBlock(evaId, month)).toMatchObject({ ok: true });

    const expenses = await loadMonthExpensesFor(evaId, month);
    expect(expenses.ok && expenses.value.map((e) => e.mark).sort()).toEqual([
      "pending-mine",
      "personal",
      "split-waiting",
    ]);
    expect(
      expenses.ok &&
        expenses.value.filter((e) => e.organizerName === "Casa").map((e) => e.myValueCents),
    ).toEqual([0, 0]);

    const pending = await loadPendingFor(evaId);
    expect(pending.ok && pending.value.toConfirm.map((e) => e.authorLabel)).toEqual(["Fabi"]);
    // The waiting split is Fabi's missing part, not Eva's.
    expect(pending.ok && pending.value.waiting).toEqual([]);
    const fabiPending = await loadPendingFor(identityOf(fabi.person));
    // Fabi has neither income nor consent. app.month_split (U1, U2) gives one reason per missing
    // member, the income first: her income is what the Pendências ask for (BR6.3).
    expect(fabiPending.ok && fabiPending.value.waiting).toEqual([
      {
        organizerId: casa.organizerId,
        organizerName: "Casa",
        months: [month],
        missing: ["income"],
      },
    ]);
    // With a source, her consent is what is still missing.
    await handleCreateIncomeSource(
      { name: "Salário", defaultCents: 200_000, startMonth: month },
      deps(identityOf(fabi.person)),
    );
    const fabiAfterIncome = await loadPendingFor(identityOf(fabi.person));
    expect(fabiAfterIncome.ok && fabiAfterIncome.value.waiting).toEqual([
      {
        organizerId: casa.organizerId,
        organizerName: "Casa",
        months: [month],
        missing: ["consent"],
      },
    ]);
    expect(await loadPendingBlock(evaId)).toEqual({
      ok: true,
      value: { toConfirm: 1, refused: 0, waiting: 0, cardInvites: 0 },
    });

    expect(
      await loadOrganizerTopFor(evaId, { organizerId: casa.organizerId, kind: "shared" }, month),
    ).toEqual({
      ok: true,
      value: {
        expenseCents: 40_000,
        outsideTotalCents: 5_000,
        myShare: { myShareCents: 0, partial: true },
      },
    });

    // One dashboard.read line per block, with its block and never a value (NFR7.18).
    const blocks = logged("dashboard.read").map((l) => [l.block, l.outcome]);
    expect(blocks).toEqual(
      expect.arrayContaining([
        ["balance", "ok"],
        ["organizers", "ok"],
        ["categories", "ok"],
        ["expenses", "ok"],
        ["pending", "ok"],
      ]),
    );
    expect(lines.join("")).not.toMatch(/40000|300000|100000/);
  });
});
