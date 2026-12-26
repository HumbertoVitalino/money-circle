import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor } from "@/app/_server/personal-balance-deps";
import { servicesFor } from "@/app/_server/use-cases";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import type { BenefitsPortV1 } from "@/benefits/contracts/benefits-port.v1";
import type { ShareInputV2 } from "@/ledger/contracts/ledger-port.v2";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { balancePortsOver } from "@/testing/balance-harness";
import { type InMemoryStore, inMemoryBenefits, todayIn } from "@/testing/in-memory";
import { arrangeOwned, backdateJoin } from "../support/balance";
import { casaPaidAs, createBenefitAs, personalPaidAs, rechargeAs } from "../support/benefits";
import { adminSql, appServerSql } from "../support/db";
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

// Intent 261206, U7 (NFR3.50; team.md "Regras que existem em TypeScript e em SQL"): the scene of
// U4's equivalence test with expenses paid with a benefit, in the local Supabase and, copied row by
// row (support/mirror.ts, now with the mark and the benefits), in the in-memory doubles. The share
// inputs (app.my_share_inputs without the paid expenses), the Divisão, the balance and the breakdown
// of each month, and the balance and month use of the benefit (app.my_benefit_balances,
// app.my_benefit_usage), answer the same through the same ports. The examples of the stories are
// used as they are: R$ 60,00 in her Pessoal (AC6.2.1) and R$ 90,00 "Só minha" in the Casa
// (AC6.2.2), both paid with her VR, count zero in her balance (BR2.3).
const admin = adminSql();
const appServer = appServerSql();
const FROM = "2025-10";
const TO = "2025-12";
const SLOW = 120_000;

let casa: SplitCasa;
let ana: SplitMember;
let rafa: SplitMember;
let vr: string;
let store: InMemoryStore;

afterAll(async () => {
  await closeDatabase();
});

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, FROM);
  for (const member of casa.members) await backdateJoin(admin, member.membershipId, FROM);
  await backdateOrganizer(admin, ana.person.space.organizerId, FROM);
  await backdateJoin(admin, ana.person.space.membershipId, FROM);
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  await addSource(appServer, ana, { startMonth: FROM, amountCents: 600_000 });
  await addSource(appServer, rafa, { startMonth: FROM, amountCents: 300_000 });

  vr = await createBenefitAs(appServer, ana.person.id, "vr");
  await rechargeAs(appServer, ana.person.id, vr, {
    amountCents: 50_000,
    rechargedOn: "2025-10-01",
  });

  const owned = (input: Parameters<typeof arrangeOwned>[2]) => arrangeOwned(admin, casa, input);
  await owned({ month: "2025-10", amountCents: 10_000, author: rafa, ownership: "split" });
  // AC6.2.2: R$ 90,00 "Só minha" in the Casa, paid with her VR.
  await casaPaidAs(appServer, casa, ana, {
    benefitId: vr,
    occurredOn: "2025-10-12",
    amountCents: 9_000,
  });
  // AC6.2.1: R$ 60,00 in her Pessoal, paid with her VR.
  await personalPaidAs(appServer, ana, {
    benefitId: vr,
    occurredOn: "2025-11-08",
    amountCents: 6_000,
  });
  await owned({ month: "2025-11", amountCents: 1_000, author: ana, ownership: "author" });
  await owned({ month: "2025-11", amountCents: 4_000, author: ana, ownership: "split" });
  await owned({ month: "2025-12", amountCents: 3_000, author: ana, ownership: "split" });
  await owned({ month: "2025-12", amountCents: 700, author: rafa, ownership: "author" });
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key)
              values (${ana.person.space.organizerId}, 'expense', 1_111,
                      ${ana.person.space.expenseCategoryId}, '2025-12-10',
                      ${ana.person.space.membershipId}, gen_random_uuid())`;

  for (const [member, cents] of [
    [ana, 100_000],
    [rafa, 50_000],
  ] as const) {
    await admin`insert into app.starting_wealth (person_id, amount_cents, start_month)
                values (${member.person.id}, ${cents}, ${`${FROM}-01`}::date)`;
  }

  store = await mirrorStore(
    admin,
    casa.members.map((m) => m.person.id),
    [casa.organizerId, ...casa.members.map((m) => m.person.space.organizerId)],
  );
}, SLOW);

type BalancePorts = ReturnType<typeof balancePortsOver>;

/** The same reads, in the same order, over any of the two sets of ports. */
async function readAll(ports: BalancePorts, benefits: BenefitsPortV1) {
  const months = monthsBetween(FROM, TO);
  const inputs = await ports.ledger.getMyShareInputs(FROM, TO);
  const shares = await ports.incomeSplit.getMyShares(FROM, TO);
  const balances = [];
  const breakdowns = [];
  const usage = [];
  for (const month of months) {
    balances.push(await ports.personalBalance.getMonthBalance(month));
    breakdowns.push(await ports.personalBalance.getMyMonthBreakdown(month));
    usage.push(await benefits.getUsage(vr, month));
  }
  const listed = await benefits.listBenefits();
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
    usage: usage.map((u) => (u.ok ? sorted(u.value) : u)),
    benefits: listed.ok ? sorted(listed.value) : listed,
  };
}

function fromDatabase(member: SplitMember) {
  return withPersonTransaction(member.person, (tx) => {
    const services = servicesFor(tx, member.person.id);
    const balance = balanceDepsFor(tx, services);
    return readAll(
      {
        organizers: services.organizers,
        ledger: services.ledger,
        income: balance.income,
        incomeSplit: balance.incomeSplit,
        personalBalance: balance.personalBalance,
      } as BalancePorts,
      services.benefits,
    );
  });
}

function fromMemory(member: SplitMember) {
  const benefits = createBenefitsPort({
    repository: inMemoryBenefits(store, member.person.id),
    today: () => todayIn(store),
  });
  return readAll(balancePortsOver(store, member.person.id), benefits);
}

describe("the Pago com in TypeScript and in SQL (NFR3.50)", () => {
  it.each(["Ana", "Rafa"])(
    "%s: the share inputs, the Divisão, the balance, the breakdown and the benefit are the same",
    async (name) => {
      const member = casa.members.find((m) => m.person.name === name)!;
      const database = await fromDatabase(member);
      const memory = await fromMemory(member);
      expect(memory.inputs).toEqual(database.inputs);
      expect(memory.shares).toEqual(database.shares);
      expect(memory.balances).toEqual(database.balances);
      expect(memory.breakdowns).toEqual(database.breakdowns);
      expect(memory.usage).toEqual(database.usage);
      expect(memory.benefits).toEqual(database.benefits);
      expect(Array.isArray(database.inputs) && database.inputs.length).toBeGreaterThan(0);
      expect(database.balances.every((b) => b.ok)).toBe(true);
    },
    SLOW,
  );

  it("the R$ 90,00 and the R$ 60,00 paid with her VR count zero for Ana (AC6.2.1, AC6.2.2)", async () => {
    const database = await fromDatabase(ana);
    const inputs = (database.inputs as string[]).map((s) => JSON.parse(s) as ShareInputV2);
    // October in the Casa: only Rafa's Dividida; her "Só minha" paid with the VR is not there.
    expect(
      inputs
        .filter((i) => i.organizerId === casa.organizerId && i.month === "2025-10")
        .map((i) => [i.rule, i.amountCents]),
    ).toEqual([["split", 10_000]]);
    // Her Pessoal: only December's R$ 11,11; November's R$ 60,00 paid with the VR is not there.
    expect(
      inputs
        .filter((i) => i.organizerId === ana.person.space.organizerId)
        .map((i) => [i.month, i.amountCents]),
    ).toEqual([["2025-12", 1_111]]);
    // The VR: R$ 500,00 recharged, R$ 150,00 spent.
    const benefits = (database.benefits as string[]).map(
      (s) => JSON.parse(s) as { benefitId: string; balanceCents: number },
    );
    expect(benefits).toEqual([expect.objectContaining({ benefitId: vr, balanceCents: 35_000 })]);
  });

  it("Rafa's reads never carry Ana's benefit", async () => {
    const database = await fromDatabase(rafa);
    expect(JSON.stringify(database)).not.toContain(vr);
    expect(database.benefits).toEqual([]);
  });
});
