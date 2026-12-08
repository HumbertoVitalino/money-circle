import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRecordTransaction } from "@/app/(app)/app-handlers";
import { handleMonthOverview, handleSwitcherBalances } from "@/app/(app)/overview-handlers";
import { handleExport } from "@/app/(app)/perfil/exportar/export-handler";
import { loadHomeFor, loadSummaryPage } from "@/app/_server/overview-use-cases";
import { activateSignedInPerson } from "@/app/_server/use-cases";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import { proxy } from "@/proxy";
import { adminSql, createAuthUser, testAcceptance } from "../support/db";

// NFR7.12, NFR13.12, NFR14.6, NFR9.24, F1–F5: the U5 server side against the local Supabase:
// the export from another origin and without a session, its headers and file name, the home
// and the summary loads, and logs and metrics without amounts, names, descriptions or ids.
const admin = adminSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const SECRET_DESCRIPTION = `Presente ${randomUUID().slice(0, 8)}`;
const SECRET_AMOUNT = 876_543;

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

const deps = (identity: Identity | null, origin: string | null = ORIGIN) => ({
  meta: { origin, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity,
});

async function recordSecret(person: Person) {
  const recorded = await handleRecordTransaction(
    {
      organizerId: person.organizerId,
      amountCents: SECRET_AMOUNT,
      categoryId: person.categoryId,
      idempotencyKey: randomUUID(),
      description: SECRET_DESCRIPTION,
    },
    deps(person),
  );
  if (!recorded.ok) throw new Error(`record failed: ${recorded.message}`);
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

describe("POST /perfil/exportar refuses another origin and a missing session (NFR14.6)", () => {
  it("answers 403 from another origin or without Origin, with no file", async () => {
    const ana = await activatedPerson("Ana");
    for (const origin of ["https://evil.example", null]) {
      const response = await handleExport({ origin, identity: ana, correlationId: randomUUID() });
      expect(response.status).toBe(403);
      expect(response.headers.get("content-disposition")).toBeNull();
      expect(await response.text()).not.toContain("Data;Organizador");
    }
  });

  it("sends a request without session to Entrar in the proxy, and the handler answers 401", async () => {
    const redirected = await proxy(
      new NextRequest(`${ORIGIN}/perfil/exportar`, { method: "POST", headers: { origin: ORIGIN } }),
    );
    expect(redirected.status).toBe(307);
    expect(new URL(redirected.headers.get("location") ?? "").pathname).toBe("/entrar");
    const forbidden = await proxy(
      new NextRequest(`${ORIGIN}/perfil/exportar`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(forbidden.status).toBe(403);
    const response = await handleExport({
      origin: ORIGIN,
      identity: null,
      correlationId: randomUUID(),
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("also protects /resumo in the proxy", async () => {
    const response = await proxy(new NextRequest(`${ORIGIN}/resumo?mes=2026-01`));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/entrar");
  });
});

describe("the export's answer (F5, security-design.md)", () => {
  it("sends the whole CSV as an attachment named only with the day's date, never stored", async () => {
    const bia = await activatedPerson("Bia");
    await recordSecret(bia);
    const now = new Date();
    const response = await handleExport({
      origin: ORIGIN,
      identity: bia,
      correlationId: randomUUID(),
      now,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="orcabeto-lancamentos-${civilDateInSaoPaulo(now)}.csv"`,
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes).replace(/^﻿/, "");
    expect(text.split("\r\n")[0]).toBe(
      "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou",
    );
    expect(text).toContain(`;Pessoal;Saída;Alimentação;-8765,43;${SECRET_DESCRIPTION};Bia`);
  });

  it("answers an error and no file when the export fails, and logs the failure (NFR9.24)", async () => {
    const caio = await activatedPerson("Caio");
    const report = vi.fn(async () => {});
    const response = await handleExport(
      { origin: ORIGIN, identity: caio, correlationId: randomUUID() },
      {
        run: async () => {
          throw new Error("connection lost");
        },
        report,
      },
    );
    expect(response.status).toBe(500);
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(await response.text()).toBe("Não foi possível exportar. Tentar de novo.");
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "unexpected", errorType: "Error", count: 0 }),
    );
  });
});

describe("the home, the summary and the balances through the server (F1–F4)", () => {
  it("brings the BalanceCard with the home and the summary of a month in the address", async () => {
    const duda = await activatedPerson("Duda");
    await recordSecret(duda);
    const home = await loadHomeFor(duda, { month: "2099-01" }, { correlationId: randomUUID() });
    expect(home.ok).toBe(true);
    if (!home.ok) return;
    // A future month in the address falls back to the current one (BR19.6).
    expect(home.value.month).toBe(home.value.currentMonth);
    expect(home.value.balance).toMatchObject({
      expenseCents: SECRET_AMOUNT,
      balanceCents: -SECRET_AMOUNT,
    });

    const summary = await loadSummaryPage(duda, {}, { correlationId: randomUUID() });
    expect(summary).toMatchObject({
      ok: true,
      value: {
        organizer: { name: "Pessoal" },
        overview: { categories: [{ name: "Alimentação", percent: 100 }] },
      },
    });
    const past = await handleMonthOverview({ month: "2020-01" }, deps(duda));
    expect(past).toMatchObject({
      ok: true,
      value: { month: "2020-01", overview: { categories: [] } },
    });
    expect(await handleMonthOverview({ month: "janeiro" }, deps(duda))).toMatchObject({
      ok: false,
      kind: "validation",
    });
    expect(
      await handleMonthOverview({ month: "2020-01" }, deps(duda, "https://evil.example")),
    ).toMatchObject({
      ok: false,
      kind: "forbidden",
    });
  });

  it("answers the balances of the person's own organizers only (NFR3.23)", async () => {
    const eva = await activatedPerson("Eva");
    const fabio = await activatedPerson("Fabio");
    await recordSecret(eva);
    const balances = await handleSwitcherBalances(
      { organizerIds: [eva.organizerId, fabio.organizerId] },
      deps(eva),
    );
    // Intent 261206, U4 (BR7.3): the switcher shows each organizer's expenses of the month.
    expect(balances).toEqual({
      ok: true,
      value: [{ organizerId: eva.organizerId, expenseCents: SECRET_AMOUNT }],
    });
    expect(await handleSwitcherBalances({ organizerIds: ["x"] }, deps(eva))).toMatchObject({
      kind: "validation",
    });
    expect(await handleSwitcherBalances({ organizerIds: [] }, deps(null))).toMatchObject({
      kind: "unauthenticated",
    });
  });
});

describe("logs and metrics (NFR7.12, NFR13.12)", () => {
  it("never logs or measures an amount, a name, a description or an id; the export logs its count", async () => {
    const gil = await activatedPerson("Gil");
    await recordSecret(gil);
    await handleExport({ origin: ORIGIN, identity: gil, correlationId: randomUUID() });
    await handleSwitcherBalances({ organizerIds: [gil.organizerId] }, deps(gil));
    await handleMonthOverview({ month: "2026-01" }, deps(gil));

    const written = lines.join("");
    for (const secret of [
      SECRET_DESCRIPTION,
      String(SECRET_AMOUNT),
      "8765,43",
      "Gil",
      "Pessoal",
      "Alimentação",
      gil.organizerId,
      gil.personId,
      "orcabeto-lancamentos",
    ]) {
      expect(written).not.toContain(secret);
    }
    const exportLine = lines.find((line) => line.includes('"route":"overview.export"'));
    expect(JSON.parse(exportLine!)).toMatchObject({ outcome: "ok", count: 1 });
    await vi.waitFor(async () => {
      const routes = await admin<{ route: string }[]>`
        select distinct route from private.request_metric
        where route in ('overview.month', 'overview.balances', 'overview.export')`;
      expect(routes.map((r) => r.route).sort()).toEqual([
        "overview.balances",
        "overview.export",
        "overview.month",
      ]);
    });
    const metrics = await admin<{ route: string; outcome: string }[]>`
      select route, outcome from private.request_metric where route like 'overview.%'`;
    for (const row of metrics) {
      expect(`${row.route} ${row.outcome}`).not.toMatch(
        /Gil|Presente|876543|[0-9a-f]{8}-[0-9a-f]{4}/,
      );
    }
  });
});
