import { describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asAnonymousAuthenticated,
  asPerson,
  expectDbError,
  SQLSTATE,
} from "../support/db";
import {
  addSource,
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  frozenMonthsOf,
  giveConsent,
  leftoversOf,
  monthSplitAs,
} from "../support/income-split";
import {
  arrangeCard,
  arrangePurchase,
  arrangeSeries,
  currentMonth,
  ensureAs,
  shiftMonth,
} from "../support/ledger";
import { arrangeNamedPerson } from "../support/organizers";

// NFR3.28, NFR3.29, NFR7.15, NFR9.26 and BR20.7: the restricted paths of U6 against the local
// Supabase: the split of a month without the hidden income, the private total no client can run,
// the freeze in its three cases (valid, repeated, improper), the consent withdrawal and the
// organizer cleanup as owner and as member; and the split mark copied by the U4 functions. Since
// intent 261206 (U1) every income is the person's profile income (tests/integration/u1-income/
// month-split.test.ts and freeze.test.ts hold the full rules).
const admin = adminSql();
const appServer = appServerSql();
const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);

const HIDDEN = 612_345;
const SHOWN = 387_655;

describe("app.month_split (NFR3.28, BR20.8, BR20.10, BR20.12)", () => {
  it("answers proportions and exact shares, the shown income, never the hidden one", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
    const [ana, rafa] = casa.members;
    const month = await currentMonth(admin);
    await giveConsent(appServer, casa, ana!, "proportion");
    await giveConsent(appServer, casa, rafa!, "amount");
    await addSource(appServer, ana!, { startMonth: month, amountCents: HIDDEN });
    await addSource(appServer, rafa!, { startMonth: month, amountCents: SHOWN });
    await arrangeExpense(admin, casa, { month, amountCents: 100_001, day: 1 });
    await arrangeExpense(admin, casa, {
      month,
      amountCents: 50_000,
      ownership: "author",
      day: 1,
    });

    const split = await monthSplitAs(appServer, rafa!, casa.organizerId, month);

    expect(split).toMatchObject({ status: "complete", month, splitTotalCents: 100_001 });
    const members = split.members as Record<string, unknown>[];
    const anaRow = members.find((m) => m.membershipId === ana!.membershipId)!;
    const rafaRow = members.find((m) => m.membershipId === rafa!.membershipId)!;
    expect(anaRow).toMatchObject({ reported: true, incomeCents: null });
    expect(rafaRow).toMatchObject({ reported: true, incomeCents: SHOWN });
    expect(Number(anaRow.shareCents) + Number(rafaRow.shareCents)).toBe(100_001);
    expect(Number(anaRow.proportionBasisPoints) + Number(rafaRow.proportionBasisPoints)).toBe(
      10_000,
    );
    // The hidden income appears nowhere in the answer, for any member.
    for (const member of [ana!, rafa!]) {
      const answer = await monthSplitAs(appServer, member, casa.organizerId, month);
      expect(JSON.stringify(answer)).not.toContain(String(HIDDEN));
    }
  });

  it("gives 60% / R$ 1.920,00 and 40% / R$ 1.280,00 (AC5.4.1) and no share while someone is missing (AC5.5.1)", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const month = await currentMonth(admin);
    // Caio gives the consent but has no income in his profile.
    await arrangeIncomes(appServer, casa, month, [600_000, 400_000, undefined]);
    await arrangeExpense(admin, casa, { month, amountCents: 320_000, day: 1 });

    const missing = await monthSplitAs(appServer, casa.members[0]!, casa.organizerId, month);
    expect(missing.status).toBe("missing");
    for (const member of missing.members as Record<string, unknown>[]) {
      expect(member.shareCents).toBeNull();
      expect(member.proportionBasisPoints).toBeNull();
    }
    expect((missing.members as { reported: boolean }[]).map((m) => m.reported)).toEqual([
      true,
      true,
      false,
    ]);

    // Caio leaves without income: nothing is frozen, and the month becomes complete for two.
    const caio = casa.members[2]!;
    expect(await endAndFreeze(appServer, caio, caio)).toBe(0);
    const complete = await monthSplitAs(appServer, casa.members[0]!, casa.organizerId, month);
    expect(complete.status).toBe("complete");
    expect(
      (complete.members as Record<string, unknown>[]).map((m) => [
        m.proportionBasisPoints,
        Number(m.shareCents),
      ]),
    ).toEqual([
      [6_000, 192_000],
      [4_000, 128_000],
    ]);
  });

  it("answers no-split with proportions and without shares when nothing is split", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const month = await currentMonth(admin);
    await arrangeIncomes(appServer, casa, month, [300_000, 300_000]);
    await arrangeExpense(admin, casa, {
      month,
      amountCents: 9_000,
      ownership: "author",
      day: 1,
    });
    const split = await monthSplitAs(appServer, casa.members[1]!, casa.organizerId, month);
    expect(split).toMatchObject({ status: "no-split", splitTotalCents: 0 });
    expect((split.members as Record<string, unknown>[]).map((m) => m.shareCents)).toEqual([
      null,
      null,
    ]);
  });

  it("refuses a non-member, a missing session and an invalid month", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const outsider = await arrangeNamedPerson(appServer, admin, "x", "Xavier");
    const month = await currentMonth(admin);
    await refused(
      asPerson(
        appServer,
        outsider.id,
        (tx) => tx`select app.month_split(${casa.organizerId}::uuid, ${month})`,
      ),
    );
    await refused(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select app.month_split(${casa.organizerId}::uuid, ${month})`,
      ),
    );
    await expectDbError(
      monthSplitAs(appServer, casa.members[0]!, casa.organizerId, "2026-13"),
      "22023",
    );
  });
});

describe("private.split_expense_total (plan adjustment 1)", () => {
  it("cannot be executed by authenticated nor by app_server", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const month = await currentMonth(admin);
    await refused(
      asPerson(
        appServer,
        casa.members[0]!.person.id,
        (tx) =>
          tx`select * from private.split_expense_total(${casa.organizerId}::uuid, array[${month}])`,
      ),
    );
    await refused(
      appServer`select * from private.split_expense_total(${casa.organizerId}::uuid, array[${month}])`,
    );
    const [grant] = await admin<{ allowed: boolean }[]>`
      select has_function_privilege('authenticated',
             'private.split_expense_total(uuid, text[])', 'execute') as allowed`;
    expect(grant?.allowed).toBe(false);
  });
});

describe("app.freeze_split_on_exit (NFR3.29, NFR9.26)", () => {
  it("valid inside the exit; repeated does nothing; improper raises", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [ana, beto, caio] = casa.members as [
      (typeof casa.members)[0],
      (typeof casa.members)[0],
      (typeof casa.members)[0],
    ];
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await backdateOrganizer(admin, casa.organizerId, past);
    await arrangeIncomes(appServer, casa, past, [500_000, 300_000, 200_000]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });

    // Improper: an active membership, of someone else, outside an exit.
    await refused(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`select app.freeze_split_on_exit(${caio.membershipId}::uuid, 'removed')`,
      ),
    );
    // Improper: consent-withdrawn for another person's membership.
    await refused(
      asPerson(
        appServer,
        ana.person.id,
        (tx) =>
          tx`select app.freeze_split_on_exit(${beto.membershipId}::uuid, 'consent-withdrawn')`,
      ),
    );

    // Valid: the owner removes Caio and the freeze runs in the same transaction. The current
    // month has nothing split, so only the past one is frozen (intent 261206 BR2.7).
    expect(await endAndFreeze(appServer, ana, caio, "removed")).toBe(1);
    expect(await leftoversOf(admin, caio.membershipId, caio.person.id)).toEqual({
      settings: 0,
      sources: 1,
    });
    const frozen = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen.map((f) => [f.month, f.reason, f.total])).toEqual([[past, "removed", 10_000]]);
    for (const f of frozen) {
      expect(f.shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(f.total);
      expect(f.shares.reduce((sum, s) => sum + s.basisPoints, 0)).toBe(10_000);
    }
    expect(frozen[0]!.shares.map((s) => s.shareCents)).toEqual([5_000, 3_000, 2_000]);

    // Repetition, in another transaction: nothing changes and no error.
    const again = await asPerson(appServer, ana.person.id, async (tx) => {
      const [row] =
        await tx`select app.freeze_split_on_exit(${caio.membershipId}::uuid, 'removed') as frozen`;
      return row!.frozen;
    });
    expect(again).toBe(0);
    expect(await frozenMonthsOf(admin, casa.organizerId)).toEqual(frozen);
  });

  it("refuses a membership ended in another transaction that still has its consent", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const [, beto] = casa.members;
    const month = await currentMonth(admin);
    await arrangeIncomes(appServer, casa, month, [100_000, 100_000]);
    // Ended without its reaction (as if the consent were left behind).
    await asPerson(
      appServer,
      beto!.person.id,
      (tx) => tx`select app.end_membership(${beto!.membershipId}::uuid, 'left')`,
    );
    await refused(
      asPerson(
        appServer,
        beto!.person.id,
        (tx) => tx`select app.freeze_split_on_exit(${beto!.membershipId}::uuid, 'left')`,
      ),
    );
    expect(await frozenMonthsOf(admin, casa.organizerId)).toEqual([]);
  });
});

describe("app.withdraw_income_consent (BR20.6, NFR7.15)", () => {
  it("freezes the ready months, then deletes the preference of the caller, never her income", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const [ana, beto] = casa.members;
    const month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    await backdateOrganizer(admin, casa.organizerId, past);
    await arrangeIncomes(appServer, casa, past, [700_000, 300_000]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 10_001 });

    const frozen = await asPerson(appServer, beto!.person.id, async (tx) => {
      const [row] =
        await tx`select app.withdraw_income_consent(${casa.organizerId}::uuid) as frozen`;
      return row!.frozen;
    });

    expect(frozen).toBe(1);
    expect(await leftoversOf(admin, beto!.membershipId, beto!.person.id)).toEqual({
      settings: 0,
      sources: 1,
    });
    const [snapshot] = await frozenMonthsOf(admin, casa.organizerId);
    expect(snapshot).toMatchObject({ month: past, reason: "consent-withdrawn", total: 10_001 });
    // The centavo goes to the 70% (AC5.4.2); the snapshot tables keep no income column.
    expect(snapshot!.shares.map((s) => s.shareCents)).toEqual([7_001, 3_000]);
    const columns = await admin<{ column_name: string }[]>`
      select column_name from information_schema.columns
      where table_schema = 'app' and table_name in ('split_snapshot', 'split_snapshot_share')`;
    expect(columns.map((c) => c.column_name)).not.toContain("amount_cents");
    // Beto is "missing" his consent again in the open month.
    const open = await monthSplitAs(appServer, ana!, casa.organizerId, month);
    expect(open.status).toBe("missing");
    expect(
      (open.members as Record<string, unknown>[]).find(
        (m) => m.membershipId === beto!.membershipId,
      ),
    ).toMatchObject({ missingReason: "no-consent" });
    // An outsider cannot withdraw anything.
    const outsider = await arrangeNamedPerson(appServer, admin, "x", "Xavier");
    await refused(
      asPerson(
        appServer,
        outsider.id,
        (tx) => tx`select app.withdraw_income_consent(${casa.organizerId}::uuid)`,
      ),
    );
  });
});

describe("app.delete_organizer_income_split (BR20.13, NFR9.26)", () => {
  it("only the active owner deletes preferences and frozen months; repeating finds nothing", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    const [ana, beto, caio] = casa.members;
    const month = await currentMonth(admin);
    await arrangeIncomes(appServer, casa, month, [1_000, 2_000, 3_000]);
    await arrangeExpense(admin, casa, { month, amountCents: 600, day: 1 });
    expect(await endAndFreeze(appServer, caio!, caio!)).toBe(1);
    const call = (personId: string) =>
      asPerson(
        appServer,
        personId,
        (tx) => tx`select app.delete_organizer_income_split(${casa.organizerId}::uuid)`,
      );

    await refused(call(beto!.person.id));
    await call(ana!.person.id);
    await call(ana!.person.id);

    const [row] = await admin`
      select (select count(*)::int from app.income_sharing_settings where organizer_id = ${casa.organizerId}) as settings,
             (select count(*)::int from app.split_snapshot where organizer_id = ${casa.organizerId}) as snapshots,
             (select count(*)::int from app.income_source
               where person_id = any(${[ana!.person.id, beto!.person.id]}::uuid[])) as sources`;
    // The members' profile incomes are theirs and stay (ADR-016).
    expect(row).toEqual({ settings: 0, snapshots: 0, sources: 2 });
  });
});

describe("de quem é in the U4 functions (intent 261206 U3: BR5.1; BR20.7, AC2.9.3)", () => {
  it("occurrences copy the series' ownership and installments copy the purchase's", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    const ana = casa.members[0]!;
    const month = await currentMonth(admin);
    const seriesId = await arrangeSeries(admin, {
      organizerId: casa.organizerId,
      authorMembershipId: ana.membershipId,
      categoryId: casa.categoryId,
      startMonth: shiftMonth(month, -2),
    });
    await admin`update app.recurring_series set ownership = 'author' where id = ${seriesId}`;
    await ensureAs(appServer, ana.person, casa.organizerId, month);
    const occurrences = await admin`select distinct ownership from app.transaction
                                    where recurring_series_id = ${seriesId}`;
    expect(occurrences).toEqual([{ ownership: "author" }]);

    const cardId = await arrangeCard(appServer, ana.person, { closingDay: 5 });
    const purchaseId = await arrangePurchase(appServer, ana.person, {
      organizerId: casa.organizerId,
      authorMembershipId: ana.membershipId,
      categoryId: casa.categoryId,
      cardId,
      closingDay: 5,
      totalAmountCents: 30_000,
      installmentCount: 3,
      purchasedOn: `${month}-01`,
    });
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`update app.installment_purchase set ownership = 'author' where id = ${purchaseId}`;
      await tx`select app.write_installments(${purchaseId}::uuid)`;
    });
    const installments = await admin`select distinct ownership from app.transaction
                                     where installment_purchase_id = ${purchaseId}`;
    expect(installments).toEqual([{ ownership: "author" }]);
  });
});
