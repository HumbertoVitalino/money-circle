// savings/contracts/savings-port.contract.ts — the contract suite of SavingsPortV1 (contract 8,
// intent 261206 U6; NFR8.12). The same cases run against the in-memory doubles
// (src/savings/application/savings-port.test.ts) and against the local database
// (tests/integration/u6-savings/savings-port.test.ts), so the doubles answer as the database does:
// the rules of the boxes, the movements with their keys, the history by pages, the sums by month
// and the isolation between people. Used only by tests.
import { describe, expect, it } from "vitest";
import type { CivilDate, MonthRef } from "@/shared-kernel/month-ref";
import type { SavingsPortV1 } from "./savings-port.v1";

export interface SavingsContractWorld {
  /** Ana: a starting wealth from `startMonth`, at least one month before `today`. */
  ana: SavingsPortV1;
  /** Rafa: another person, with a starting wealth. */
  rafa: SavingsPortV1;
  /** Bia: no starting wealth (NFR3.49). */
  bia: SavingsPortV1;
  startMonth: MonthRef;
  today: CivilDate;
}

const key = () => crypto.randomUUID();

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

async function boxOf(port: SavingsPortV1, boxId: string) {
  return value(await port.listMyBoxes()).find((b) => b.boxId === boxId);
}

export function savingsPortContract(label: string, setup: () => Promise<SavingsContractWorld>) {
  describe(`SavingsPortV1 contract (${label})`, () => {
    it("creates a box with the name trimmed and the initial value, zero by default (BR1.1, BR1.2)", async () => {
      const w = await setup();
      const reserva = value(await w.ana.createBox("  Reserva  ", 300_000));
      expect(reserva).toMatchObject({
        name: "Reserva",
        currentValueCents: 300_000,
        archived: false,
      });
      const viagem = value(await w.ana.createBox("Viagem"));
      expect(viagem.currentValueCents).toBe(0);
      expect(value(await w.ana.listMyBoxes()).map((b) => b.name)).toEqual(["Reserva", "Viagem"]);
      expect(value(await w.ana.getBoxesTotal())).toEqual({ totalCents: 300_000 });
    });

    it("refuses an invalid name or value and a repeated name among the boxes not archived", async () => {
      const w = await setup();
      expect(await w.ana.createBox("   ")).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", reason: "name.invalid" },
      });
      expect(await w.ana.createBox("x".repeat(41))).toMatchObject({
        error: { code: "VALIDATION", reason: "name.invalid" },
      });
      expect(await w.ana.createBox("Carro", -1)).toMatchObject({
        error: { code: "VALIDATION", reason: "value.invalid" },
      });
      value(await w.ana.createBox("Carro"));
      expect(await w.ana.createBox("CARRO")).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "name.taken" },
      });
      // Another person may use the same name (BR3.1).
      expect((await w.rafa.createBox("Carro")).ok).toBe(true);
    });

    it("invests and redeems; the sums by month have zero in a month without movements (BR1.4, BR1.6, NFR1.58)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva"));
      const first = `${w.startMonth}-01`;
      expect(
        await w.ana.invest(box.boxId, {
          amountCents: 100_000,
          occurredOn: first,
          idempotencyKey: key(),
        }),
      ).toEqual({ ok: true, value: undefined });
      value(
        await w.ana.invest(box.boxId, {
          amountCents: 5_000,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      );
      value(
        await w.ana.redeem(box.boxId, {
          amountCents: 40_000,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      );
      expect((await boxOf(w.ana, box.boxId))?.currentValueCents).toBe(65_000);
      const months = value(await w.ana.getMonthlyMovements(w.startMonth, w.today.slice(0, 7)));
      expect(months[0]).toEqual({ month: w.startMonth, investedCents: 100_000, redeemedCents: 0 });
      expect(months.at(-1)).toEqual({
        month: w.today.slice(0, 7),
        investedCents: 5_000,
        redeemedCents: 40_000,
      });
      expect(months.slice(1, -1).every((m) => m.investedCents === 0 && m.redeemedCents === 0)).toBe(
        true,
      );
      expect(await w.ana.getMonthlyMovements("2026-13", "2026-01")).toMatchObject({
        error: { code: "VALIDATION" },
      });
    });

    it("refuses a redemption above the value, and nothing changes (AC5.1.3)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva", 60_000));
      expect(
        await w.ana.redeem(box.boxId, {
          amountCents: 70_000,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      ).toMatchObject({ ok: false, error: { code: "VALIDATION", reason: "redeem.aboveValue" } });
      expect((await boxOf(w.ana, box.boxId))?.currentValueCents).toBe(60_000);
    });

    it("refuses a date out of range, and any movement without a starting wealth (BR1.9, NFR3.49)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva", 1_000));
      for (const occurredOn of ["2000-01-01", "2999-12-31"]) {
        expect(
          await w.ana.invest(box.boxId, { amountCents: 1, occurredOn, idempotencyKey: key() }),
        ).toMatchObject({ error: { code: "VALIDATION", reason: "date.outOfRange" } });
      }
      const biaBox = value(await w.bia.createBox("Reserva", 1_000));
      expect(
        await w.bia.redeem(biaBox.boxId, {
          amountCents: 1,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      ).toEqual({ ok: false, error: { code: "NOT_FOUND", reason: "wealth.missing" } });
    });

    it("the same key answers the first time; with another content it is idempotency.mismatch (BR1.11)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva"));
      const input = { amountCents: 500, occurredOn: w.today, idempotencyKey: key() };
      value(await w.ana.invest(box.boxId, input));
      value(await w.ana.invest(box.boxId, input));
      expect((await boxOf(w.ana, box.boxId))?.currentValueCents).toBe(500);
      expect(value(await w.ana.listBoxMovements(box.boxId)).items).toHaveLength(1);
      expect(await w.ana.invest(box.boxId, { ...input, amountCents: 501 })).toMatchObject({
        error: { code: "VALIDATION", reason: "idempotency.mismatch" },
      });
    });

    it("archives only at zero, refuses changes while archived and restores without repeating a name (BR1.7, BR1.8)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Antiga", 100));
      expect(await w.ana.archiveBox(box.boxId)).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "box.notEmpty" },
      });
      value(await w.ana.updateValue(box.boxId, 0));
      value(await w.ana.archiveBox(box.boxId));
      expect(await boxOf(w.ana, box.boxId)).toMatchObject({ archived: true });
      expect(
        await w.ana.invest(box.boxId, {
          amountCents: 1,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      ).toMatchObject({ error: { code: "CONFLICT", reason: "box.archived" } });
      expect(await w.ana.renameBox(box.boxId, "Outra")).toMatchObject({
        error: { code: "CONFLICT", reason: "box.archived" },
      });
      expect(await w.ana.updateValue(box.boxId, 10)).toMatchObject({
        error: { code: "CONFLICT", reason: "box.archived" },
      });
      value(await w.ana.createBox("antiga"));
      expect(await w.ana.restoreBox(box.boxId)).toEqual({
        ok: false,
        error: { code: "CONFLICT", reason: "name.taken" },
      });
      const other = value(await w.ana.createBox("Mais uma"));
      value(await w.ana.archiveBox(other.boxId));
      value(await w.ana.restoreBox(other.boxId));
      expect(await boxOf(w.ana, other.boxId)).toMatchObject({ archived: false });
      // Restoring a box already active changes nothing.
      expect(await w.ana.restoreBox(other.boxId)).toEqual({ ok: true, value: undefined });
    });

    it("renames and updates the value within the rules (BR1.1, BR1.7)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva", 60_000));
      value(await w.ana.createBox("Viagem"));
      expect(await w.ana.renameBox(box.boxId, " Emergência ")).toEqual({
        ok: true,
        value: undefined,
      });
      expect(await w.ana.renameBox(box.boxId, "viagem")).toMatchObject({
        error: { code: "CONFLICT", reason: "name.taken" },
      });
      expect(await w.ana.updateValue(box.boxId, 65_000)).toEqual({ ok: true, value: undefined });
      expect(await boxOf(w.ana, box.boxId)).toMatchObject({
        name: "Emergência",
        currentValueCents: 65_000,
      });
      expect(await w.ana.updateValue(box.boxId, 10_000_000_000)).toMatchObject({
        error: { code: "VALIDATION", reason: "value.invalid" },
      });
    });

    it("pages the history, 50 at a time, and deleting a movement undoes it once (NFR1.64, BR1.10)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva"));
      for (let i = 0; i < 51; i += 1) {
        value(
          await w.ana.invest(box.boxId, {
            amountCents: 100,
            occurredOn: w.today,
            idempotencyKey: key(),
          }),
        );
      }
      const first = value(await w.ana.listBoxMovements(box.boxId));
      expect(first.items).toHaveLength(50);
      expect(first.nextCursor).not.toBeNull();
      const second = value(await w.ana.listBoxMovements(box.boxId, first.nextCursor!));
      expect(second).toMatchObject({ nextCursor: null });
      expect(second.items).toHaveLength(1);
      const ids = new Set([...first.items, ...second.items].map((m) => m.movementId));
      expect(ids.size).toBe(51);

      const target = second.items[0]!;
      expect(await w.ana.deleteMovement(target.movementId)).toEqual({ ok: true, value: undefined });
      expect((await boxOf(w.ana, box.boxId))?.currentValueCents).toBe(5_000);
      expect(await w.ana.deleteMovement(target.movementId)).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      value(await w.ana.updateValue(box.boxId, 50));
      expect(await w.ana.deleteMovement(first.items[0]!.movementId)).toMatchObject({
        error: { code: "CONFLICT", reason: "movement.wouldGoNegative" },
      });
      expect(await w.ana.listBoxMovements(box.boxId, "not-a-cursor")).toMatchObject({
        error: { code: "VALIDATION" },
      });
    });

    it("another person neither sees nor changes her boxes and movements: NOT_FOUND (BR3.1)", async () => {
      const w = await setup();
      const box = value(await w.ana.createBox("Reserva", 1_000));
      value(
        await w.ana.invest(box.boxId, {
          amountCents: 10,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      );
      const [movement] = value(await w.ana.listBoxMovements(box.boxId)).items;
      expect(value(await w.rafa.listMyBoxes()).some((b) => b.boxId === box.boxId)).toBe(false);
      const notFound = { ok: false, error: { code: "NOT_FOUND" } };
      expect(await w.rafa.listBoxMovements(box.boxId)).toMatchObject(notFound);
      expect(await w.rafa.renameBox(box.boxId, "Minha")).toMatchObject(notFound);
      expect(await w.rafa.updateValue(box.boxId, 0)).toMatchObject(notFound);
      expect(await w.rafa.archiveBox(box.boxId)).toMatchObject(notFound);
      expect(
        await w.rafa.redeem(box.boxId, {
          amountCents: 1,
          occurredOn: w.today,
          idempotencyKey: key(),
        }),
      ).toMatchObject(notFound);
      expect(await w.rafa.deleteMovement(movement!.movementId)).toMatchObject(notFound);
      expect(await w.rafa.renameBox("not-a-uuid", "X")).toMatchObject(notFound);
      expect(value(await w.rafa.getBoxesTotal())).toEqual({ totalCents: 0 });
      expect((await boxOf(w.ana, box.boxId))?.currentValueCents).toBe(1_010);
    });
  });
}
