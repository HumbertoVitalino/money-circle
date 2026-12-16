// benefits/contracts/benefits-port.contract.ts — the contract suite of BenefitsPortV1 (contract 9,
// intent 261206 U7; NFR8.12a). The same cases run against the in-memory doubles
// (src/benefits/application/benefits-port.test.ts) and against the local database
// (tests/integration/u7-benefits/benefits-port.test.ts), so the doubles answer as the database
// does: one active benefit of each kind, the name, archiving and restoring, the recharges with
// their keys and pages, the balance, and the isolation between people. Used only by tests.
import { describe, expect, it } from "vitest";
import type { CivilDate } from "@/shared-kernel/month-ref";
import type { BenefitsPortV1 } from "./benefits-port.v1";

export interface BenefitsContractWorld {
  /** Ana: no benefit yet. */
  ana: BenefitsPortV1;
  /** Rafa: another person, no benefit yet. */
  rafa: BenefitsPortV1;
  today: CivilDate;
}

const key = () => crypto.randomUUID();

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

/** "YYYY-MM-DD" `days` before `date`. */
function daysBefore(date: CivilDate, days: number): string {
  const at = new Date(`${date}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() - days);
  return at.toISOString().slice(0, 10);
}

export function benefitsPortContract(label: string, setup: () => Promise<BenefitsContractWorld>) {
  describe(`BenefitsPortV1 contract (${label})`, () => {
    it("creates a VR and a VA with the name trimmed, VR first, balance zero (BR1.1)", async () => {
      const w = await setup();
      const va = value(await w.ana.createBenefit("va", "  VA Alelo  "));
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      expect(va).toMatchObject({ kind: "va", name: "VA Alelo", archived: false, balanceCents: 0 });
      expect(value(await w.ana.listBenefits()).map((b) => b.benefitId)).toEqual([
        vr.benefitId,
        va.benefitId,
      ]);
    });

    it("refuses a second active benefit of a kind, an invalid kind and an invalid name", async () => {
      const w = await setup();
      value(await w.ana.createBenefit("vr", "VR"));
      expect(await w.ana.createBenefit("vr", "Outro")).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "benefit.kindTaken" },
      });
      expect(await w.ana.createBenefit("vt" as "vr", "VT")).toMatchObject({
        error: { code: "VALIDATION", reason: "kind.invalid" },
      });
      expect(await w.ana.createBenefit("va", "x".repeat(41))).toMatchObject({
        error: { code: "VALIDATION", reason: "name.invalid" },
      });
      expect(await w.ana.createBenefit("va", "   ")).toMatchObject({
        error: { code: "VALIDATION", reason: "name.invalid" },
      });
    });

    it("renames, also an archived benefit; another person's benefit is NOT_FOUND (Q1, BR4.1)", async () => {
      const w = await setup();
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      expect(await w.ana.renameBenefit(vr.benefitId, " VR Ticket ")).toEqual({
        ok: true,
        value: undefined,
      });
      value(await w.ana.archiveBenefit(vr.benefitId));
      value(await w.ana.renameBenefit(vr.benefitId, "VR antigo"));
      expect(value(await w.ana.listBenefits())[0]).toMatchObject({
        name: "VR antigo",
        archived: true,
      });
      expect(await w.rafa.renameBenefit(vr.benefitId, "Meu")).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
    });

    it("archives and restores; restoring with another active of the kind is CONFLICT (BR1.6)", async () => {
      const w = await setup();
      const old = value(await w.ana.createBenefit("vr", "VR antigo"));
      value(await w.ana.archiveBenefit(old.benefitId));
      value(await w.ana.archiveBenefit(old.benefitId));
      expect(value(await w.ana.isMyActiveBenefit(old.benefitId))).toBe(false);
      const current = value(await w.ana.createBenefit("vr", "VR novo"));
      expect(await w.ana.restoreBenefit(old.benefitId)).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "benefit.kindTaken" },
      });
      value(await w.ana.archiveBenefit(current.benefitId));
      value(await w.ana.restoreBenefit(old.benefitId));
      expect(value(await w.ana.isMyActiveBenefit(old.benefitId))).toBe(true);
      expect(await w.rafa.archiveBenefit(old.benefitId)).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
    });

    it("a recharge raises the balance; the same key with the same content answers the first (F2)", async () => {
      const w = await setup();
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      const call = { amountCents: 80_000, rechargedOn: w.today, idempotencyKey: key() };
      const first = value(await w.ana.recharge(vr.benefitId, call));
      expect(value(await w.ana.recharge(vr.benefitId, call))).toEqual(first);
      expect(await w.ana.recharge(vr.benefitId, { ...call, amountCents: 1 })).toMatchObject({
        error: { code: "VALIDATION", reason: "idempotency.mismatch" },
      });
      expect(value(await w.ana.listBenefits())[0]?.balanceCents).toBe(80_000);
    });

    it("refuses a recharge in the future, of zero, on an archived benefit or of another person (BR1.3)", async () => {
      const w = await setup();
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      const base = { amountCents: 100, rechargedOn: w.today, idempotencyKey: key() };
      const tomorrow = new Date(`${w.today}T12:00:00Z`);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      expect(
        await w.ana.recharge(vr.benefitId, {
          ...base,
          rechargedOn: tomorrow.toISOString().slice(0, 10),
        }),
      ).toMatchObject({ error: { code: "VALIDATION", reason: "date.future" } });
      expect(await w.ana.recharge(vr.benefitId, { ...base, amountCents: 0 })).toMatchObject({
        error: { code: "VALIDATION", reason: "amount.invalid" },
      });
      expect(await w.rafa.recharge(vr.benefitId, { ...base, idempotencyKey: key() })).toMatchObject(
        { error: { code: "NOT_FOUND" } },
      );
      value(await w.ana.archiveBenefit(vr.benefitId));
      expect(await w.ana.recharge(vr.benefitId, { ...base, idempotencyKey: key() })).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "benefit.archived" },
      });
    });

    it("lists the recharges newest first by pages of 50 and deletes one; the balance follows (BR1.5)", async () => {
      const w = await setup();
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      for (let day = 0; day < 52; day += 1) {
        value(
          await w.ana.recharge(vr.benefitId, {
            amountCents: 100,
            rechargedOn: daysBefore(w.today, day),
            idempotencyKey: key(),
          }),
        );
      }
      const first = value(await w.ana.listRecharges(vr.benefitId));
      expect(first.items).toHaveLength(50);
      expect(first.items[0]?.rechargedOn).toBe(w.today);
      expect(first.nextCursor).not.toBeNull();
      const second = value(await w.ana.listRecharges(vr.benefitId, first.nextCursor!));
      expect(second.items).toHaveLength(2);
      expect(second.nextCursor).toBeNull();
      value(await w.ana.deleteRecharge(first.items[0]!.rechargeId));
      expect(value(await w.ana.listBenefits())[0]?.balanceCents).toBe(5_100);
      expect(await w.ana.deleteRecharge(first.items[0]!.rechargeId)).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      expect(await w.ana.listRecharges(vr.benefitId, "not-a-cursor")).toMatchObject({
        error: { code: "VALIDATION", reason: "cursor.invalid" },
      });
    });

    it("keeps people apart: Rafa reads none of Ana's benefits, recharges or use (BR4.1)", async () => {
      const w = await setup();
      const vr = value(await w.ana.createBenefit("vr", "VR"));
      value(
        await w.ana.recharge(vr.benefitId, {
          amountCents: 100,
          rechargedOn: w.today,
          idempotencyKey: key(),
        }),
      );
      expect(value(await w.rafa.listBenefits())).toEqual([]);
      expect(await w.rafa.listRecharges(vr.benefitId)).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      expect(value(await w.rafa.getUsage(vr.benefitId, w.today.slice(0, 7)))).toEqual([]);
      expect(value(await w.rafa.isMyActiveBenefit(vr.benefitId))).toBe(false);
      expect(await w.ana.getUsage(vr.benefitId, "2026-13")).toMatchObject({
        error: { code: "VALIDATION", reason: "month.invalid" },
      });
    });
  });
}
