import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor } from "@/app/_server/personal-balance-deps";
import { servicesFor } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { balancePortsOver } from "@/testing/balance-harness";
import type { InMemoryStore } from "@/testing/in-memory";
import {
  arrangeCategory,
  arrangeOwned,
  arrangeSnapshot,
  backdateExit,
  backdateJoin,
} from "../support/balance";
import { adminSql, appServerSql, asPerson } from "../support/db";
import {
  addSource,
  arrangeSplitCasa,
  backdateOrganizer,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { monthsBetween } from "../support/ledger";
import { mirrorStore } from "../support/mirror";
import { arrangeMember, arrangeShared } from "../support/organizers";

// Intent 261206, U4 (NFR8.8; team.md "Regras que existem em TypeScript e em SQL"): the same scene
// in the local Supabase and, copied row by row (support/mirror.ts), in the in-memory doubles. The
// share inputs of the restricted function, the Divisão of each month, the balance of each month
// and the breakdown answer the same for each person, through the same ports. The scene has every
// "de quem é" (Dividida, Só minha, Só de [nome] confirmed, pending and refused), a month waiting
// for an income, a frozen month, a participation that ended, an organizer left and a return to it
// in another month, an organizer with one member and a Pessoal.
const admin = adminSql();
const appServer = appServerSql();
const FROM = "2025-10";
const TO = "2026-03";
const SLOW = 120_000;

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let bia: SplitMember;
let store: InMemoryStore;

afterAll(async () => {
  await closeDatabase();
});

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa", "Bia"]);
  [ana, rafa, bia] = casa.members as [SplitMember, SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, FROM);
  // Everyone joined in October, before Rafa's exit in January (a membership never joins after
  // it ended: the windows order the participations by joining date).
  for (const member of casa.members) await backdateJoin(admin, member.membershipId, FROM);
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  await addSource(appServer, ana, { startMonth: FROM, amountCents: 600_000 });
  await addSource(appServer, rafa, { startMonth: FROM, amountCents: 300_000 });
  // Bia's income starts in November: October waits for her.
  await addSource(appServer, bia, { startMonth: "2025-11", amountCents: 100_000 });
  const mercado = await arrangeCategory(admin, casa.organizerId, "Mercado");
  const owned = (input: Parameters<typeof arrangeOwned>[2]) => arrangeOwned(admin, casa, input);
  await owned({ month: "2025-10", amountCents: 9_999, author: rafa, ownership: "split" });
  await owned({ month: "2025-10", amountCents: 1_000, author: ana, ownership: "author" });
  await owned({
    month: "2025-11",
    amountCents: 12_345,
    author: ana,
    ownership: "split",
    categoryId: mercado,
  });
  await owned({
    month: "2025-11",
    amountCents: 2_222,
    author: rafa,
    ownership: "member",
    owner: ana,
    status: "confirmed",
  });
  await owned({
    month: "2025-11",
    amountCents: 333,
    author: rafa,
    ownership: "member",
    owner: ana,
    status: "pending",
  });
  await owned({
    month: "2025-11",
    amountCents: 444,
    author: ana,
    ownership: "member",
    owner: rafa,
    status: "refused",
  });
  await owned({ month: "2025-11", amountCents: 555, author: bia, ownership: "author" });
  await owned({ month: "2025-12", amountCents: 7_777, author: bia, ownership: "split" });
  await owned({
    month: "2025-12",
    amountCents: 888,
    author: ana,
    ownership: "member",
    owner: bia,
    status: "confirmed",
  });
  await arrangeSnapshot(admin, casa, "2025-12", 7_777, [
    { member: ana, basisPoints: 5_000, shareCents: 3_889 },
    { member: rafa, basisPoints: 3_000, shareCents: 2_333 },
    { member: bia, basisPoints: 2_000, shareCents: 1_555 },
  ]);
  await owned({ month: "2026-01", amountCents: 6_000, author: ana, ownership: "split" });
  await owned({ month: "2026-01", amountCents: 700, author: rafa, ownership: "author" });
  await owned({ month: "2026-02", amountCents: 5_000, author: bia, ownership: "split" });
  await owned({ month: "2026-03", amountCents: 4_000, author: ana, ownership: "split" });

  // Rafa leaves in January and comes back in March, with a new membership and his consent.
  await asPerson(
    appServer,
    rafa.person.id,
    (tx) => tx`select app.end_membership(${rafa.membershipId}::uuid, 'left')`,
  );
  await backdateExit(admin, rafa.membershipId, "2026-01");
  const back = await arrangeMember(admin, casa.organizerId, rafa.person, new Date());
  await backdateJoin(admin, back, "2026-03");
  await giveConsent(appServer, casa, { person: rafa.person, membershipId: back });

  // Ana's Solo, with her as the only member, and an expense of her Pessoal.
  const solo = await arrangeShared(appServer, ana.person, "Solo");
  await backdateOrganizer(admin, solo.organizerId, FROM);
  await backdateJoin(admin, solo.ownerMembershipId, FROM);
  const soloCategory = await arrangeCategory(admin, solo.organizerId, "Moradia");
  await arrangeOwned(
    admin,
    { organizerId: solo.organizerId, categoryId: soloCategory, members: [ana] },
    {
      month: "2026-01",
      amountCents: 3_000,
      author: { person: ana.person, membershipId: solo.ownerMembershipId },
      ownership: "split",
    },
  );
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key)
              values (${ana.person.space.organizerId}, 'expense', 1_111,
                      ${ana.person.space.expenseCategoryId}, '2026-02-10',
                      ${ana.person.space.membershipId}, gen_random_uuid())`;

  // Everyone's starting wealth, informed in October.
  for (const [member, cents] of [
    [ana, 100_000],
    [rafa, 50_000],
    [bia, 0],
  ] as const) {
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${member.person.id}, ${cents}, ${`${FROM}-01`}::date)`;
  }

  store = await mirrorStore(
    admin,
    casa.members.map((m) => m.person.id),
    [casa.organizerId, solo.organizerId, ...casa.members.map((m) => m.person.space.organizerId)],
  );
}, SLOW);

/** The same reads, in the same order, over any of the two sets of ports. */
async function readAll(ports: ReturnType<typeof balancePortsOver>) {
  const months = monthsBetween(FROM, TO);
  const inputs = await ports.ledger.getMyShareInputs(FROM, TO);
  const shares = await ports.incomeSplit.getMyShares(FROM, TO);
  const balances = [];
  const breakdowns = [];
  for (const month of months) {
    balances.push(await ports.personalBalance.getMonthBalance(month));
    breakdowns.push(await ports.personalBalance.getMyMonthBreakdown(month));
  }
  const sorted = <T>(rows: T[]) => [...rows].map((r) => JSON.stringify(r)).sort();
  return {
    inputs: inputs.ok ? sorted(inputs.value) : inputs,
    shares: shares.ok ? sorted(shares.value) : shares,
    balances,
    breakdowns: breakdowns.map((b) =>
      b.ok
        ? { byOrganizer: sorted(b.value.byOrganizer), byCategory: sorted(b.value.byCategory) }
        : b,
    ),
  };
}

function fromDatabase(member: SplitMember) {
  return withPersonTransaction(member.person, (tx) => {
    const services = servicesFor(tx, member.person.id);
    const balance = balanceDepsFor(tx, services);
    return readAll({
      organizers: services.organizers,
      ledger: services.ledger,
      income: balance.income,
      incomeSplit: balance.incomeSplit,
      personalBalance: balance.personalBalance,
    });
  });
}

describe("PersonalBalance in TypeScript and in SQL (NFR8.8)", () => {
  it.each(["Ana", "Rafa", "Bia"])(
    "%s: the share inputs, the Divisão, the balance and the breakdown of each month are the same",
    async (name) => {
      const member = casa.members.find((m) => m.person.name === name)!;
      const database = await fromDatabase(member);
      const memory = await readAll(balancePortsOver(store, member.person.id));
      expect(memory.inputs).toEqual(database.inputs);
      expect(memory.shares).toEqual(database.shares);
      expect(memory.balances).toEqual(database.balances);
      expect(memory.breakdowns).toEqual(database.breakdowns);
      // The scene is not empty for anyone: each one has sums and months.
      expect(Array.isArray(database.inputs) && database.inputs.length).toBeGreaterThan(0);
      expect(database.balances.every((b) => b.ok)).toBe(true);
    },
    SLOW,
  );

  it("Rafa sees the months he left as an organizer left, and the frozen December with his share", async () => {
    const database = await fromDatabase(rafa);
    const shares = (database.shares as string[]).map(
      (s) => JSON.parse(s) as { month: string; left: boolean; status: string; shareCents?: number },
    );
    expect(shares.filter((s) => s.left).map((s) => [s.month, s.status])).toEqual([
      ["2025-10", "left-unsettled"],
      ["2025-11", "left-unsettled"],
      ["2025-12", "frozen"],
      ["2026-01", "left-unsettled"],
    ]);
    expect(shares.find((s) => s.left && s.month === "2025-12")?.shareCents).toBe(2_333);
    // Back in March: the active window starts at the month he came back.
    expect(shares.filter((s) => !s.left).map((s) => s.month)).toEqual(["2026-03"]);
  });
});
