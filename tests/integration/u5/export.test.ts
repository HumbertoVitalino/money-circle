import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { servicesFor } from "@/app/_server/use-cases";
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
import { exportTransactions } from "@/monthly-overview/application/export-transactions";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, asPerson } from "../support/db";
import {
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// BR19.8–BR19.12, NFR1.20, NFR3.24, NFR7.11, NFR9.24, NFR10.12, AC6.1.1–AC6.1.3: the export
// against the local Supabase, composed as the server does it, in the person's transaction.
const admin = adminSql();
const appServer = appServerSql();
const HEADER = "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou";

afterAll(async () => {
  await closeDatabase();
});

type ExportLedger = Pick<
  LedgerPortV2,
  "ensureMonth" | "getTransactionMonthRange" | "listExpensesForExport"
>;

function exportFor(
  session: PersonSession,
  wrap: (ledger: ExportLedger) => ExportLedger = (l) => l,
) {
  return withPersonTransaction(session, (tx) => {
    const services = servicesFor(tx, session.personId);
    return exportTransactions({
      organizers: services.organizers,
      ledger: wrap(services.ledger),
      categories: services.categories,
    });
  });
}

function linesOf(content: string): string[] {
  expect(content.startsWith("﻿")).toBe(true);
  return content.slice(1).split("\r\n").slice(0, -1);
}

async function insertRow(input: {
  organizerId: string;
  membershipId: string;
  categoryId: string;
  amountCents: number;
  occurredOn: string;
  description?: string | null;
}) {
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, description, author_membership_id,
                                           idempotency_key)
              values (${input.organizerId}, 'expense', ${input.amountCents}, ${input.categoryId},
                      ${input.occurredOn}, ${input.description ?? null}, ${input.membershipId},
                      ${randomUUID()})`;
}

async function expenseCategory(organizerId: string, name: string): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${id}, ${organizerId}, ${name}, 'expense', true, 0)`;
  return id;
}

describe("Pessoal and Casa (AC6.1.1–AC6.1.3)", () => {
  let ana: NamedPerson;
  let beto: NamedPerson;
  let casa: string;
  let betoMembership: string;

  beforeAll(async () => {
    ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
    beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
    const shared = await arrangeShared(appServer, ana, "Casa");
    casa = shared.organizerId;
    betoMembership = await arrangeMember(admin, casa, beto);
    const moradia = await expenseCategory(casa, "Moradia");
    // Ana's own transaction of the personal space moves to a known date.
    await admin`update app.transaction set occurred_on = '2026-10-01'
                where organizer_id = ${ana.space.organizerId}`;
    await insertRow({
      organizerId: casa,
      membershipId: shared.ownerMembershipId,
      categoryId: moradia,
      amountCents: 210_000,
      occurredOn: "2026-10-01",
      description: "=SOMA(1)",
    });
    await insertRow({
      organizerId: casa,
      membershipId: betoMembership,
      categoryId: moradia,
      amountCents: 3_000,
      occurredOn: "2027-01-05",
      description: "Luz; janeiro",
    });
  });

  it("exports both organizers with names, authors, future rows and formulas as text", async () => {
    const file = await exportFor(ana);
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    expect(file.value.rowCount).toBe(3);
    expect(file.value.fileName).toMatch(/^orcabeto-lancamentos-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(linesOf(file.value.content)).toEqual([
      HEADER,
      "01/10/2026;Casa;Saída;Moradia;-2100,00;'=SOMA(1);Ana",
      "01/10/2026;Pessoal;Saída;Alimentação;-50,00;;Ana",
      '05/01/2027;Casa;Saída;Moradia;-30,00;"Luz; janeiro";Beto',
    ]);
  });

  it("has no income, wealth, balance, savings or benefit column (NFR7.11, AC6.1.2; 261206 NFR2.26, BR7.5, AC7.1.3)", async () => {
    const file = await exportFor(ana);
    const header = file.ok ? linesOf(file.value.content)[0]! : "";
    expect(header).toBe(HEADER);
    expect(header.toLowerCase()).not.toMatch(/renda|propor|cota/);
    expect(header.toLowerCase()).not.toMatch(/patrim|saldo|caixinha|benef/);
  });

  it("leaves out the organizer Beto left and shows him as ex-membro to Ana (NFR3.24, BR19.12)", async () => {
    await asPerson(
      appServer,
      beto.id,
      (tx) => tx`select app.end_membership(${betoMembership}::uuid, 'left')`,
    );
    const betoFile = await exportFor(beto);
    expect(betoFile.ok && linesOf(betoFile.value.content)).toEqual([
      HEADER,
      expect.stringMatching(/;Pessoal;Saída;Alimentação;-50,00;;Beto$/),
    ]);
    const anaFile = await exportFor(ana);
    expect(anaFile.ok && linesOf(anaFile.value.content).at(-1)).toBe(
      '05/01/2027;Casa;Saída;Moradia;-30,00;"Luz; janeiro";ex-membro',
    );
  });

  it("delivers no file when a window fails in the middle of the reading (NFR9.24)", async () => {
    await insertRow({
      organizerId: ana.space.organizerId,
      membershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
      amountCents: 100,
      occurredOn: "2016-01-10",
    });
    let windows = 0;
    const failing = (ledger: ExportLedger): ExportLedger => ({
      ensureMonth: (...args) => ledger.ensureMonth(...args),
      getTransactionMonthRange: (...args) => ledger.getTransactionMonthRange(...args),
      listExpensesForExport: async (...args) => {
        windows += 1;
        if (windows === 2) throw new Error("connection lost");
        return ledger.listExpensesForExport(...args);
      },
    });
    await expect(exportFor(ana, failing)).rejects.toThrow();
    expect(windows).toBe(2);
  });
});

describe("volume: 10.000 transactions in 3 organizers over 10 years (NFR1.20, NFR10.12)", () => {
  let carla: NamedPerson;

  beforeAll(async () => {
    carla = await arrangeNamedPerson(appServer, admin, "c", "Carla");
    const casa = await arrangeShared(appServer, carla, "Casa");
    const sitio = await arrangeShared(appServer, carla, "Sítio");
    const spaces = [
      [carla.space.organizerId, carla.space.membershipId, carla.space.expenseCategoryId],
      [
        casa.organizerId,
        casa.ownerMembershipId,
        await expenseCategory(casa.organizerId, "Moradia"),
      ],
      [
        sitio.organizerId,
        sitio.ownerMembershipId,
        await expenseCategory(sitio.organizerId, "Lazer"),
      ],
    ] as const;
    for (const [organizerId, membershipId, categoryId] of spaces) {
      await admin`
        insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                     description, author_membership_id, idempotency_key)
        select ${organizerId}, 'expense', 100 + g, ${categoryId},
               date '2016-12-01' + (g % 3650), 'Compra ' || g, ${membershipId}, gen_random_uuid()
        from generate_series(1, 3333) as g`;
    }
    await admin.unsafe("vacuum analyze app.transaction");
  });

  it("builds the whole file in up to 8 s, in date order", async () => {
    const started = performance.now();
    const file = await exportFor(carla);
    const elapsed = performance.now() - started;
    console.info(`export-ms: ${Math.round(elapsed)}`);
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    // 3 × 3.333 plus the personal space's own transaction of today.
    expect(file.value.rowCount).toBe(10_000);
    const lines = linesOf(file.value.content).slice(1);
    expect(lines).toHaveLength(10_000);
    const isoDates = lines.map((l) => l.slice(6, 10) + l.slice(3, 5) + l.slice(0, 2));
    expect(isoDates).toEqual([...isoDates].sort());
    expect(elapsed).toBeLessThan(8_000);
  });
});
