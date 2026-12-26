import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql } from "../support/db";
import { addOneOff, adjustSource } from "../support/income-adjustments";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  frozenMonthsOf,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U2: app.freeze_split_on_exit with the month adjustments and the readiness of
// BR3.6 (BR3.4, D-01, NFR1.16). The freeze uses the adjustment of that moment; a month where a
// member is at zero freezes with her at 0% and share 0; a month whose incomes add up to zero is not
// frozen; one-off incomes never count; nothing of the adjustment is stored in the snapshot.
const admin = adminSql();
const appServer = appServerSql();

let month: string;
let past: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;
let sources: string[];

beforeEach(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  sources = await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
});

describe("the freeze with adjustments (BR3.4)", () => {
  it("uses the adjusted amount of that moment", async () => {
    await adjustSource(appServer, beto, sources[1]!, past, 900_000);
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    // Ana 600, Beto 900, Caio 100: 1.600,00.
    expect(frozen!.shares.map((s) => [s.membershipId, s.basisPoints, s.shareCents])).toEqual([
      [beto.membershipId, 5625, 5_625],
      [ana.membershipId, 3750, 3_750],
      [caio.membershipId, 625, 625],
    ]);
  });

  it("one-off incomes do not count in the freeze (BR2.6)", async () => {
    await addOneOff(appServer, caio, { receivedOn: `${past}-05`, amountCents: 999_999 });
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen!.shares.find((s) => s.membershipId === caio.membershipId)?.basisPoints).toBe(
      1000,
    );
  });
});

describe("income zero (BR3.6, D-01)", () => {
  it("a month with a member at zero freezes with her at 0% and share 0", async () => {
    await adjustSource(appServer, caio, sources[2]!, past, 0);
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen!.shares.find((s) => s.membershipId === caio.membershipId)).toMatchObject({
      basisPoints: 0,
      shareCents: 0,
    });
    expect(frozen!.shares.reduce((sum, s) => sum + s.shareCents, 0)).toBe(10_000);
    expect(frozen!.shares.reduce((sum, s) => sum + s.basisPoints, 0)).toBe(10_000);
  });

  it("a month whose incomes add up to zero is not frozen", async () => {
    for (const [index, member] of [ana, beto, caio].entries()) {
      await adjustSource(appServer, member, sources[index]!, past, 0);
    }
    expect(await endAndFreeze(appServer, caio, caio)).toBe(0);
    expect(await frozenMonthsOf(admin, casa.organizerId)).toEqual([]);
  });

  it("the snapshot stores proportions and shares, never the adjustment", async () => {
    await adjustSource(appServer, ana, sources[0]!, past, 123_457);
    await endAndFreeze(appServer, caio, caio);
    const columns = await admin<{ name: string }[]>`
      select column_name as name from information_schema.columns
      where table_schema = 'app' and table_name in ('split_snapshot', 'split_snapshot_share')`;
    expect(columns.map((c) => c.name).join(",")).not.toMatch(/income|adjust/);
    const [hit] = await admin<{ found: number }[]>`
      select count(*)::int as found from app.split_snapshot_share sh
      join app.split_snapshot s on s.id = sh.snapshot_id
      where s.organizer_id = ${casa.organizerId} and sh.share_cents = 123457`;
    expect(hit?.found).toBe(0);
  });
});
