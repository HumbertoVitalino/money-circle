import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// NFR3.27: Row Level Security of income_sharing_settings, split_snapshot and split_snapshot_share
// in the four operations, as a non-member (Beto), as another member (Caio) and as the person
// herself (Ana); the frozen months are read by the active members and never written directly.
// Since intent 261206 (U1) the income is the person's profile income, whose RLS is tested in
// tests/integration/u1-income/rls.test.ts.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let ana: SplitMember;
let caio: SplitMember;
let beto: NamedPerson;
let month: string;
let past: string;

const asAna = <T>(fn: (tx: TxSql) => Promise<T>) => asPerson(appServer, ana.person.id, fn);
const asCaio = <T>(fn: (tx: TxSql) => Promise<T>) => asPerson(appServer, caio.person.id, fn);
const asBeto = <T>(fn: (tx: TxSql) => Promise<T>) => asPerson(appServer, beto.id, fn);
const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Caio", "Davi"]);
  [ana, caio] = casa.members as [SplitMember, SplitMember];
  beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  await backdateOrganizer(admin, casa.organizerId, past);
  await arrangeIncomes(appServer, casa, past, [600_000, 400_000, 200_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 320_000 });
  // Davi leaves: the past month is frozen for the members who stay.
  const davi = casa.members[2]!;
  await endAndFreeze(appServer, davi, davi);
});

describe("income_sharing_settings (NFR3.27, BR20.5)", () => {
  it("each member reads and changes only her own preference; the non-member sees none", async () => {
    const own = await asCaio((tx) => tx`select membership_id from app.income_sharing_settings`);
    expect(own.map((r) => r.membership_id)).toEqual([caio.membershipId]);
    expect(await asBeto((tx) => tx`select 1 from app.income_sharing_settings`)).toHaveLength(0);
    const other = await asCaio(
      (tx) => tx`update app.income_sharing_settings set visibility = 'amount'
                 where membership_id = ${ana.membershipId} returning membership_id`,
    );
    expect(other).toHaveLength(0);
    const mine = await asAna(
      (tx) => tx`update app.income_sharing_settings set visibility = 'amount'
                 where membership_id = ${ana.membershipId} returning visibility`,
    );
    expect(mine).toEqual([{ visibility: "amount" }]);
    await asAna(
      (tx) => tx`update app.income_sharing_settings set visibility = 'proportion'
                 where membership_id = ${ana.membershipId}`,
    );
  });

  it("refuses inserting for someone else, writing the consent date and deleting directly", async () => {
    await refused(
      asBeto(
        (tx) => tx`insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
                   values (${randomUUID()}, ${casa.organizerId}, 'proportion')`,
      ),
    );
    await refused(
      asAna(
        (tx) => tx`update app.income_sharing_settings set consent_accepted_at = now()
                   where membership_id = ${ana.membershipId}`,
      ),
    );
    await refused(
      asAna(
        (tx) => tx`delete from app.income_sharing_settings
                   where membership_id = ${ana.membershipId}`,
      ),
    );
  });
});

describe("split_snapshot and split_snapshot_share (NFR3.27)", () => {
  it("active members read the frozen month; the non-member and the ex-member read nothing", async () => {
    const snapshots = await asCaio((tx) => tx`select month, reason from app.split_snapshot`);
    expect(snapshots).toEqual([{ month: past, reason: "left" }]);
    const shares = await asAna((tx) => tx`select membership_id from app.split_snapshot_share`);
    expect(shares).toHaveLength(3);
    expect(await asBeto((tx) => tx`select 1 from app.split_snapshot`)).toHaveLength(0);
    expect(await asBeto((tx) => tx`select 1 from app.split_snapshot_share`)).toHaveLength(0);
    const davi = casa.members[2]!;
    expect(
      await asPerson(appServer, davi.person.id, (tx) => tx`select 1 from app.split_snapshot`),
    ).toHaveLength(0);
  });

  it("nobody writes, changes or deletes a frozen month directly", async () => {
    const [snapshot] = await admin`select id from app.split_snapshot
                                   where organizer_id = ${casa.organizerId}`;
    await refused(
      asAna(
        (tx) => tx`insert into app.split_snapshot (organizer_id, month, split_total_cents,
                                                  reason_membership_id, reason)
                   values (${casa.organizerId}, ${month}, 1, ${ana.membershipId}, 'left')`,
      ),
    );
    await refused(asAna((tx) => tx`update app.split_snapshot set split_total_cents = 0`));
    await refused(asAna((tx) => tx`delete from app.split_snapshot where id = ${snapshot!.id}`));
    await refused(asAna((tx) => tx`update app.split_snapshot_share set share_cents = 0`));
    await refused(asAna((tx) => tx`delete from app.split_snapshot_share`));
    await refused(
      asAna(
        (tx) => tx`insert into app.split_snapshot_share (snapshot_id, membership_id,
                                                        proportion_basis_points, share_cents)
                   values (${snapshot!.id}, ${ana.membershipId}, 10000, 1)`,
      ),
    );
  });
});

describe("split_mode in the Ledger tables (BR20.7)", () => {
  it("an active member changes the mark; a non-member changes nothing", async () => {
    const id = await arrangeExpense(admin, casa, { month, amountCents: 1_000 });
    const changed = await asCaio(
      (tx) => tx`update app.transaction set split_mode = 'individual' where id = ${id}
                 returning split_mode`,
    );
    expect(changed).toEqual([{ split_mode: "individual" }]);
    const none = await asBeto(
      (tx) => tx`update app.transaction set split_mode = 'split' where id = ${id} returning id`,
    );
    expect(none).toHaveLength(0);
  });
});
