import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRecordTransaction } from "@/app/(app)/app-handlers";
import {
  handleDeletePurchase,
  handleDeleteTransaction,
  handleEditPurchase,
  handleEditTransaction,
  handleEndSeries,
  handleUndoTransaction,
} from "@/app/(app)/ledger-handlers";
import {
  handleArchiveCard,
  handleCreateCard,
  handleRestoreCard,
  handleUpdateCard,
} from "@/app/(app)/cartoes/card-handlers";
import { loadEditFor } from "@/app/_server/ledger-use-cases";
import { activateSignedInPerson, loadHome } from "@/app/_server/use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, createAuthUser, testAcceptance } from "../support/db";
import { shiftMonth } from "../support/ledger";

// NFR7.10, NFR13.11, NFR14.5: the U4 actions against the local Supabase: another origin, the
// session, invalid input, and logs and metrics without a card's name, a description, an amount
// or an identifier.
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const SECRET_DESCRIPTION = `Presente ${randomUUID().slice(0, 8)}`;
const SECRET_CARD = `Cartão ${randomUUID().slice(0, 8)}`;
const SECRET_AMOUNT = 987_654;

const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: `test-${randomUUID()}`,
  correlationId: randomUUID(),
});
const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: meta(origin),
  identity,
});

interface Person extends Identity {
  organizerId: string;
  categoryId: string;
}

async function activatedPerson(name: string): Promise<Person> {
  const person = await createAuthUser(name.toLowerCase(), name);
  const identity = {
    personId: person.id,
    sessionId: person.sessionId,
    verifiedEmail: person.email,
    displayName: name,
  };
  await activateSignedInPerson(identity, testAcceptance());
  const [row] = await admin`
    select o.id as organizer_id, c.id as category_id from app.organizer o
    join app.category c on c.organizer_id = o.id and c.name = 'Alimentação' and c.kind = 'expense'
    where o.personal_owner_id = ${person.id}`;
  return { ...identity, organizerId: row!.organizer_id, categoryId: row!.category_id };
}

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

async function recordWithCard(ana: Person) {
  const card = await handleCreateCard({ name: SECRET_CARD, closingDay: 5 }, deps(ana));
  if (!card.ok) throw new Error(`card failed: ${card.message}`);
  const recorded = await handleRecordTransaction(
    {
      organizerId: ana.organizerId,
      amountCents: SECRET_AMOUNT,
      categoryId: ana.categoryId,
      idempotencyKey: randomUUID(),
      description: SECRET_DESCRIPTION,
      installments: { cardId: card.value.cardId, count: 3 },
    },
    deps(ana),
  );
  if (!recorded.ok) throw new Error(`record failed: ${recorded.message}`);
  return { cardId: card.value.cardId, transactionId: recorded.value.transactionId };
}

describe("the new actions refuse another origin and a missing session (NFR14.5)", () => {
  it("changes nothing from another origin, in every new action", async () => {
    const ana = await activatedPerson("Ana");
    const { cardId, transactionId } = await recordWithCard(ana);
    const [purchase] = await admin`select id from app.installment_purchase
                                   where organizer_id = ${ana.organizerId}`;
    const target = { organizerId: ana.organizerId, transactionId };
    const calls = [
      () =>
        handleRecordTransaction(
          {
            organizerId: ana.organizerId,
            amountCents: 100,
            categoryId: ana.categoryId,
            idempotencyKey: randomUUID(),
            recurring: true,
          },
          deps(ana, "https://evil.example"),
        ),
      () => handleUndoTransaction(target, deps(ana, "https://evil.example")),
      () =>
        handleEditTransaction(
          {
            ...target,
            amountCents: 1,
            categoryId: ana.categoryId,
            occurredOn: "2026-01-01",
            description: null,
          },
          deps(ana, "https://evil.example"),
        ),
      () =>
        handleEditPurchase(
          {
            organizerId: ana.organizerId,
            purchaseId: purchase!.id,
            totalAmountCents: 1000,
            installmentCount: 2,
            purchasedOn: "2026-01-01",
            categoryId: ana.categoryId,
            description: null,
          },
          deps(ana, "https://evil.example"),
        ),
      () => handleDeleteTransaction(target, deps(ana, "https://evil.example")),
      () => handleDeletePurchase(target, deps(ana, "https://evil.example")),
      () =>
        handleEndSeries(
          { organizerId: ana.organizerId, seriesId: randomUUID(), fromMonth: "2026-12" },
          deps(ana, "https://evil.example"),
        ),
      () => handleCreateCard({ name: "Outro", closingDay: 1 }, deps(ana, "https://evil.example")),
      () =>
        handleUpdateCard(
          { cardId, name: "Outro", closingDay: 1 },
          deps(ana, "https://evil.example"),
        ),
      () => handleArchiveCard({ cardId }, deps(ana, "https://evil.example")),
      () => handleRestoreCard({ cardId }, deps(ana, "https://evil.example")),
    ];
    for (const call of calls) expect(await call()).toMatchObject({ ok: false, kind: "forbidden" });

    const [state] = await admin`
      select (select count(*)::int from app.transaction where organizer_id = ${ana.organizerId}) as tx,
             (select count(*)::int from app.recurring_series where organizer_id = ${ana.organizerId}) as series,
             (select count(*)::int from app.card where person_id = ${ana.personId}) as cards,
             (select name from app.card where id = ${cardId}) as name,
             (select total_amount_cents from app.installment_purchase where id = ${purchase!.id}) as total`;
    // The activation's transactions are none; the purchase wrote 3 installments.
    expect(state).toEqual({ tx: 3, series: 0, cards: 1, name: SECRET_CARD, total: SECRET_AMOUNT });
  });

  it("answers unauthenticated without a session and validation for an invalid input", async () => {
    const ana = await activatedPerson("Bia");
    const target = { organizerId: ana.organizerId, transactionId: randomUUID() };
    expect(await handleUndoTransaction(target, deps(null))).toMatchObject({
      kind: "unauthenticated",
    });
    expect(await handleCreateCard({ name: "X", closingDay: 1 }, deps(null))).toMatchObject({
      kind: "unauthenticated",
    });
    expect(await handleUndoTransaction({ ...target, transactionId: "x" }, deps(ana))).toMatchObject(
      { kind: "validation", reason: "input" },
    );
    expect(
      await handleRecordTransaction(
        {
          organizerId: ana.organizerId,
          amountCents: 1.5,
          categoryId: ana.categoryId,
          idempotencyKey: randomUUID(),
        },
        deps(ana),
      ),
    ).toMatchObject({ kind: "validation", reason: "input" });
    expect(await handleCreateCard({ name: "Inter", closingDay: 32 }, deps(ana))).toMatchObject({
      kind: "validation",
      message: "Informe um dia entre 1 e 31",
    });
  });
});

describe("the flows of T4, T6 and T9 through the actions", () => {
  it("refuses an income, records an expense with a description, undoes it and undoes it again", async () => {
    const ana = await activatedPerson("Caio");
    const [expense] = await admin`select id from app.category
                                  where organizer_id = ${ana.organizerId} and kind = 'expense' limit 1`;
    const input = {
      organizerId: ana.organizerId,
      amountCents: 400_000,
      categoryId: expense!.id,
      idempotencyKey: randomUUID(),
      description: "Aluguel",
    };
    // Intent 261206 (BR4.1, AC1.5.2): the server refuses an income, writing nothing.
    expect(
      await handleRecordTransaction(
        { ...input, kind: "income", idempotencyKey: randomUUID() },
        deps(ana),
      ),
    ).toMatchObject({ ok: false, kind: "validation", reason: "kind.expenseOnly" });
    const recorded = await handleRecordTransaction(input, deps(ana));
    expect(recorded).toMatchObject({ ok: true, value: { description: "Aluguel" } });
    if (!recorded.ok) return;
    const target = { organizerId: ana.organizerId, transactionId: recorded.value.transactionId };
    expect(await handleUndoTransaction(target, deps(ana))).toEqual({
      ok: true,
      value: { undone: true },
    });
    expect(await handleUndoTransaction(target, deps(ana))).toEqual({
      ok: true,
      value: { undone: false },
    });
  });

  it("ensures the month on the home, opens the edit screen and ends a series from a month", async () => {
    const ana = await activatedPerson("Duda");
    const [now] = await admin<{ month: string }[]>`
      select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM') as month`;
    const start = shiftMonth(now!.month, -2);
    const recorded = await handleRecordTransaction(
      {
        organizerId: ana.organizerId,
        amountCents: 200_000,
        categoryId: ana.categoryId,
        idempotencyKey: randomUUID(),
        occurredOn: `${start}-10`,
        recurring: true,
        description: "Aluguel",
      },
      deps(ana),
    );
    expect(recorded).toMatchObject({ ok: true, value: { recurring: true } });

    const home = await loadHome(ana);
    expect(home.ok && home.value.page.items.filter((i) => i.recurring)).toHaveLength(1);
    expect(
      lines.some((line) => line.includes('"route":"month.ensure"') && line.includes('"count":2')),
    ).toBe(true);

    const [series] =
      await admin`select id from app.recurring_series where organizer_id = ${ana.organizerId}`;
    const occurrence = home.ok ? home.value.page.items.find((i) => i.recurring) : undefined;
    const edit = await loadEditFor(ana, { transactionId: occurrence!.transactionId });
    expect(edit).toMatchObject({ ok: true, value: { editable: { type: "occurrence" } } });

    expect(
      await handleEndSeries(
        { organizerId: ana.organizerId, seriesId: series!.id, fromMonth: now!.month },
        deps(ana),
      ),
    ).toEqual({ ok: true, value: { seriesId: series!.id, deleted: false } });
    const months = await admin`select occurrence_month from app.transaction
                               where recurring_series_id = ${series!.id} order by 1`;
    expect(months.map((m) => m.occurrence_month)).toEqual([start, shiftMonth(start, 1)]);
  });

  it("never logs or measures a card's name, a description, an amount or an identifier (NFR7.10, NFR13.11)", async () => {
    const ana = await activatedPerson("Eva");
    const { cardId, transactionId } = await recordWithCard(ana);
    await handleUpdateCard({ cardId, name: SECRET_CARD, closingDay: 9 }, deps(ana));
    await handleArchiveCard({ cardId }, deps(ana));
    await handleRestoreCard({ cardId }, deps(ana));
    await handleDeletePurchase({ organizerId: ana.organizerId, transactionId }, deps(ana));

    // Intent 261206, U5 (NFR7.22): the card's id goes on the lines of the card.* codes, and only
    // there; the line of the quick record and of the purchase keep none.
    const written = lines.join("");
    for (const secret of [
      SECRET_CARD,
      SECRET_DESCRIPTION,
      String(SECRET_AMOUNT),
      transactionId,
      ana.organizerId,
    ]) {
      expect(written).not.toContain(secret);
    }
    const withCard = lines.filter((line) => line.includes(cardId));
    expect(withCard.length).toBeGreaterThan(0);
    for (const line of withCard) expect(line).toMatch(/"route":"card\./);
    await vi.waitFor(async () => {
      const routes = await admin<{ route: string }[]>`
        select distinct route from private.request_metric
        where route in ('transaction.record', 'card.create', 'card.update', 'card.archive',
                        'card.restore', 'installment.delete')`;
      expect(routes.map((r) => r.route).sort()).toEqual([
        "card.archive",
        "card.create",
        "card.restore",
        "card.update",
        "installment.delete",
        "transaction.record",
      ]);
    });
    const metrics = await admin<{ route: string; outcome: string }[]>`
      select route, outcome from private.request_metric`;
    for (const row of metrics) {
      expect(`${row.route} ${row.outcome}`).not.toMatch(
        /Cartão|Presente|987654|[0-9a-f]{8}-[0-9a-f]{4}/,
      );
    }
  });
});
