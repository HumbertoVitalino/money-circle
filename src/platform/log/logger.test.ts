import { describe, expect, it } from "vitest";
import { errorTypeOf, sanitizeLogEntry, writeLog } from "./logger";

const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

function capture() {
  const lines: string[] = [];
  return { lines, sink: (line: string) => void lines.push(line) };
}

describe("structured log (NFR13.1, BR5.2)", () => {
  it("writes one JSON line with the closed list of fields", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-11-28T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "action:recordTransaction",
        outcome: "ok",
        durationMs: 212.4,
      },
      sink,
    );
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-11-28T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "action:recordTransaction",
      outcome: "ok",
      durationMs: 212,
    });
  });

  it("drops personal and financial data even when a caller forces it", () => {
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-11-28T15:00:00.000Z",
        level: "error",
        correlationId: CORRELATION,
        route: "action:signIn",
        outcome: "unexpected",
        errorType: "TypeError",
        durationMs: 5,
        email: "ana@exemplo.com",
        displayName: "Ana Souza",
        amountCents: 5000,
        description: "Mercado do mês",
        token: "eyJhbGciOi",
        password: "senha123",
        message: "Failed for ana@exemplo.com",
        stack: "at secret()",
      },
      sink,
    );
    const line = lines[0]!;
    for (const secret of [
      "ana@exemplo.com",
      "Ana Souza",
      "5000",
      "Mercado",
      "eyJhbGciOi",
      "senha123",
      "secret()",
    ]) {
      expect(line).not.toContain(secret);
    }
    expect(Object.keys(JSON.parse(line)).sort()).toEqual(
      ["correlationId", "durationMs", "errorType", "level", "outcome", "route", "ts"].sort(),
    );
  });

  it("replaces unsafe values of allowed fields", () => {
    const entry = sanitizeLogEntry({
      ts: "not a date",
      level: "debug",
      correlationId: "ana@exemplo.com",
      route: "/inicio?email=ana@exemplo.com",
      outcome: "Saldo de R$ 50,00",
      errorType: "Erro com ana@exemplo.com",
      durationMs: Number.NaN,
    });
    expect(entry).toMatchObject({
      level: "info",
      correlationId: "unknown",
      route: "unknown",
      outcome: "unexpected",
      errorType: "Error",
      durationMs: 0,
    });
    expect(JSON.stringify(entry)).not.toContain("ana@exemplo.com");
    expect(Date.parse(entry.ts)).not.toBeNaN();
  });

  it("keeps the category action codes and no other dotted route (NFR13.7)", () => {
    for (const route of [
      "category.create",
      "category.rename",
      "category.archive",
      "category.restore",
      "category.order",
      "category.usage_unavailable",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["category.Pet", "category.ana@exemplo.com", "person.ana"]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("keeps the U4 codes and the count of month.ensure, never a card name, description, amount or id (NFR13.11)", () => {
    for (const route of [
      "transaction.record",
      "transaction.undo",
      "transaction.edit",
      "transaction.delete",
      "series.edit",
      "series.end",
      "installment.edit",
      "installment.delete",
      "card.create",
      "card.rename",
      "card.archive",
      "card.restore",
      "month.ensure",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["card.Nubank", "transaction.Mercado do mês", "month.2026-11"]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-11-28T15:00:00.000Z",
        level: "warn",
        correlationId: CORRELATION,
        route: "month.ensure",
        outcome: "ok",
        durationMs: 40,
        count: 2160,
        cardName: "Nubank da Ana",
        description: "Aluguel",
        amountCents: 210_000,
        organizerId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-11-28T15:00:00.000Z",
      level: "warn",
      correlationId: CORRELATION,
      route: "month.ensure",
      outcome: "ok",
      durationMs: 40,
      count: 2160,
    });
    for (const count of [-1, 1.5, "10"]) {
      expect(sanitizeLogEntry({ route: "month.ensure", count }).count).toBeUndefined();
    }
  });

  it("keeps the U3 action codes and the email failure kind, never personal data (NFR13.8, NFR13.9)", () => {
    for (const route of [
      "organizer.create",
      "organizer.switch",
      "organizer.delete",
      "invitation.create",
      "invitation.resend",
      "invitation.cancel",
      "invitation.open",
      "invitation.accept",
      "invitation.email_failed",
      "membership.leave",
      "membership.remove",
      "api:saude/email",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["organizer.Casa", "invitation.ana@email.com", "membership.Ana Souza"]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
    const { lines, sink } = capture();
    writeLog(
      {
        level: "warn",
        correlationId: CORRELATION,
        route: "invitation.email_failed",
        outcome: "email_failed",
        errorType: "SmtpTimeout",
        durationMs: 5_000,
        email: "beto@exemplo.com",
        organizerName: "Casa da praia",
        inviteCode: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ",
      },
      sink,
    );
    const entry = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(entry).toMatchObject({
      route: "invitation.email_failed",
      outcome: "email_failed",
      errorType: "SmtpTimeout",
    });
    for (const secret of ["beto@exemplo.com", "Casa da praia", "abcdefghijklmnop"]) {
      expect(lines[0]).not.toContain(secret);
    }
    expect(sanitizeLogEntry({ outcome: "ok", errorType: "SmtpTimeout" }).errorType).toBeUndefined();
  });

  it("keeps the U5 codes and the export's row count, never an amount, a name or an id (NFR13.12, NFR7.12)", () => {
    for (const route of ["overview.month", "overview.balances", "overview.export"]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["overview.Casa", "overview.2026-11", "overview.R$ 50,00", "overview."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-03T15:00:00.000Z",
        level: "error",
        correlationId: CORRELATION,
        route: "overview.export",
        outcome: "unexpected",
        errorType: "DataAccessError",
        durationMs: 812,
        count: 10_000,
        organizerName: "Casa da praia",
        categoryName: "Moradia",
        description: "=SOMA(1)",
        balanceCents: -210_000,
        fileName: "orcabeto-lancamentos-2026-12-03.csv",
        organizerId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-03T15:00:00.000Z",
      level: "error",
      correlationId: CORRELATION,
      route: "overview.export",
      outcome: "unexpected",
      errorType: "DataAccessError",
      durationMs: 812,
      count: 10_000,
    });
    for (const secret of ["Casa da praia", "Moradia", "SOMA", "210000", "orcabeto", "0b1c2d3e"]) {
      expect(lines[0]).not.toContain(secret);
    }
  });

  it("keeps each U6 code as its own route and the count of split.freeze, never an income, a proportion, a share or a name (NFR13.13, NFR7.14)", () => {
    for (const route of [
      "split.view",
      "split.freeze",
      "income.visibility",
      "income.consent_withdraw",
      // Intent 261206, U3 (NFR7.12, NFR7.13): the three codes of "de quem é".
      "transaction.ownership",
      "transaction.confirm",
      "transaction.refuse",
    ]) {
      const { lines, sink } = capture();
      writeLog({ route, outcome: "ok", correlationId: CORRELATION, durationMs: 3 }, sink);
      expect(JSON.parse(lines[0]!).route).toBe(route);
      expect(sanitizeLogEntry({ route }).route).not.toBe("unknown");
    }
    for (const route of ["split.Ana", "income.600000", "income.60,0%", "split."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-03T15:00:00.000Z",
        level: "error",
        correlationId: CORRELATION,
        route: "income.visibility",
        outcome: "unexpected",
        errorType: "DataAccessError",
        durationMs: 25,
        amountCents: 612_345,
        incomeCents: 612_345,
        proportionBasisPoints: 6_000,
        shareCents: 192_000,
        displayName: "Ana Souza",
        membershipId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
        message: "income 612345 of Ana Souza",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-03T15:00:00.000Z",
      level: "error",
      correlationId: CORRELATION,
      route: "income.visibility",
      outcome: "unexpected",
      errorType: "DataAccessError",
      durationMs: 25,
    });
    for (const secret of ["612345", "6000", "192000", "Ana Souza", "0b1c2d3e"]) {
      expect(lines[0]).not.toContain(secret);
    }
    expect(sanitizeLogEntry({ route: "split.freeze", count: 24 }).count).toBe(24);
  });

  it("keeps the five codes of intent 261206 U1 as they are, never a value, a source name or an id (NFR7.3, NFR7.4)", () => {
    for (const route of [
      "income_source.create",
      "income_source.change",
      "income_source.end",
      "income_source.delete",
      "split.consent",
    ]) {
      const { lines, sink } = capture();
      writeLog(
        {
          ts: "2026-12-06T15:00:00.000Z",
          level: "info",
          correlationId: CORRELATION,
          route,
          outcome: "ok",
          durationMs: 4,
          amountCents: 500_000,
          defaultCents: 500_000,
          name: "Salário da Ana",
          sourceId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
          message: "Salário da Ana 500000",
        },
        sink,
      );
      expect(JSON.parse(lines[0]!)).toEqual({
        ts: "2026-12-06T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route,
        outcome: "ok",
        durationMs: 4,
      });
      for (const secret of ["500000", "Salário", "0b1c2d3e"]) {
        expect(lines[0]).not.toContain(secret);
      }
    }
    for (const route of ["income_source.Salário", "income_source.500000", "income_source."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("keeps the four codes of intent 261206 U2 as they are, never a value, a month or a description (NFR7.9, NFR7.10)", () => {
    for (const route of [
      "income_source.adjust",
      "income_source.clear_adjustment",
      "income_one_off.add",
      "income_one_off.remove",
    ]) {
      const { lines, sink } = capture();
      writeLog(
        {
          ts: "2026-12-07T15:00:00.000Z",
          level: "info",
          correlationId: CORRELATION,
          route,
          outcome: "ok",
          durationMs: 6,
          amountCents: 420_000,
          month: "2026-12",
          receivedOn: "2026-12-05",
          description: "Bônus de Natal",
          oneOffId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
          message: "Bônus de Natal 420000",
        },
        sink,
      );
      expect(JSON.parse(lines[0]!)).toEqual({
        ts: "2026-12-07T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route,
        outcome: "ok",
        durationMs: 6,
      });
      for (const secret of ["420000", "2026-12-05", "Bônus", "0b1c2d3e", '"month"']) {
        expect(lines[0]).not.toContain(secret);
      }
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["income_one_off.Bônus", "income_one_off.420000", "income_one_off."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("keeps the codes of intent 261206 U4 with their fields, never a wealth, a balance, a share or a name (NFR7.17, NFR7.18)", () => {
    const base = { ts: "2026-12-07T15:00:00.000Z", correlationId: CORRELATION, durationMs: 9 };
    const secrets = {
      amountCents: 1_234_567,
      balanceCents: -98_765,
      myShareCents: 4_321,
      displayName: "Ana Souza",
      email: "ana@teste.local",
    };
    const { lines, sink } = capture();
    writeLog(
      {
        ...base,
        level: "info",
        route: "starting_wealth.set",
        outcome: "ok",
        created: true,
        ...secrets,
      },
      sink,
    );
    writeLog(
      {
        ...base,
        level: "info",
        route: "starting_wealth.set",
        outcome: "VALIDATION",
        created: false,
      },
      sink,
    );
    writeLog({ ...base, level: "info", route: "welcome.defer", outcome: "ok", ...secrets }, sink);
    for (const block of ["balance", "organizers", "categories", "expenses", "pending"]) {
      writeLog(
        { ...base, level: "info", route: "dashboard.read", outcome: "ok", block, ...secrets },
        sink,
      );
    }
    writeLog(
      { ...base, level: "info", route: "dashboard.read", outcome: "NOT_FOUND", block: "balance" },
      sink,
    );
    const parsed = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(parsed[0]).toEqual({
      ...base,
      level: "info",
      route: "starting_wealth.set",
      outcome: "ok",
      created: true,
    });
    expect(parsed[1]).toMatchObject({ outcome: "VALIDATION", created: false });
    expect(parsed[2]).toEqual({ ...base, level: "info", route: "welcome.defer", outcome: "ok" });
    expect(parsed.slice(3, 8).map((p) => p.block)).toEqual([
      "balance",
      "organizers",
      "categories",
      "expenses",
      "pending",
    ]);
    expect(parsed[8]).toMatchObject({
      route: "dashboard.read",
      outcome: "NOT_FOUND",
      block: "balance",
    });
    for (const line of lines) {
      for (const secret of ["1234567", "98765", "4321", "Ana", "ana@"]) {
        expect(line).not.toContain(secret);
      }
    }
  });

  it("writes the U4 balance defects with the month and only organizer ids (NFR7.19)", () => {
    const ids = ["0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d", "1b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d"];
    for (const route of ["balance.sum_mismatch", "balance.overflow"]) {
      const { lines, sink } = capture();
      writeLog(
        {
          ts: "2026-12-07T15:00:00.000Z",
          level: "error",
          correlationId: CORRELATION,
          route,
          outcome: "unexpected",
          errorType: route === "balance.overflow" ? "BalanceOverflow" : "BalanceSumMismatch",
          durationMs: 3,
          month: "2026-12",
          organizerIds: ids,
          sums: [100, 101],
        },
        sink,
      );
      expect(JSON.parse(lines[0]!)).toMatchObject({
        route,
        outcome: "unexpected",
        month: "2026-12",
        organizerIds: ids,
      });
      expect(lines[0]).not.toContain("sums");
    }
  });

  it("drops a U4 field with the wrong shape or on another code", () => {
    const entry = (input: Record<string, unknown>) =>
      sanitizeLogEntry({ outcome: "ok", correlationId: CORRELATION, ...input });
    expect(entry({ route: "dashboard.read", block: "wealth" }).block).toBeUndefined();
    expect(entry({ route: "transaction.record", block: "balance" }).block).toBeUndefined();
    expect(entry({ route: "starting_wealth.set", created: "yes" }).created).toBeUndefined();
    expect(entry({ route: "welcome.defer", created: true }).created).toBeUndefined();
    expect(entry({ route: "balance.overflow", month: "2026-13" }).month).toBeUndefined();
    expect(entry({ route: "dashboard.read", month: "2026-12" }).month).toBeUndefined();
    expect(
      entry({ route: "balance.overflow", organizerIds: ["Casa"] }).organizerIds,
    ).toBeUndefined();
    expect(
      entry({
        route: "balance.overflow",
        organizerIds: Array.from({ length: 21 }, () => CORRELATION),
      }).organizerIds,
    ).toBeUndefined();
    expect(
      entry({ route: "income_source.adjust", organizerIds: [CORRELATION] }).organizerIds,
    ).toBeUndefined();
    for (const route of ["dashboard.Saldo", "balance.1234", "starting_wealth."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
  });

  it("keeps the codes of intent 261206 U5 with their fields, never an amount, a card or person name or a person id (NFR7.22, NFR7.23)", () => {
    const CARD = "4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
    for (const route of [
      "card.create",
      "card.update",
      "card.archive",
      "card.restore",
      "card_share.invite",
      "card_share.answer",
      "card_share.cancel",
      "card_share.end",
      "card_share.auto_end",
      "invoice.read",
      "invoice.sum_mismatch",
      "invoice_payment.record",
      "invoice_payment.delete",
      "invoice_transfer.record",
      "invoice_transfer.delete",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    expect(sanitizeLogEntry({ route: "card_share.Nubank" }).route).toBe("unknown");
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-09T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "invoice_payment.record",
        outcome: "ok",
        durationMs: 80,
        cardId: CARD,
        month: "2026-12",
        replayed: true,
        amountCents: 120_000,
        cardName: "Nubank da Ana",
        guestPersonId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
        ownerLabel: "Ana",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-09T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "invoice_payment.record",
      outcome: "ok",
      durationMs: 80,
      cardId: CARD,
      month: "2026-12",
      replayed: true,
    });
    expect(sanitizeLogEntry({ route: "card_share.answer", cardId: CARD, accepted: false })).toEqual(
      expect.objectContaining({ cardId: CARD, accepted: false }),
    );
    expect(
      sanitizeLogEntry({ route: "card_share.auto_end", endReason: "no-shared-organizer" })
        .endReason,
    ).toBe("no-shared-organizer");
    expect(
      sanitizeLogEntry({
        route: "invoice.sum_mismatch",
        level: "error",
        cardId: CARD,
        month: "2026-12",
      }),
    ).toEqual(expect.objectContaining({ level: "error", cardId: CARD, month: "2026-12" }));
  });

  it("drops a U5 field with the wrong shape or on another code", () => {
    const CARD = "4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
    const line = (input: Record<string, unknown>) => sanitizeLogEntry(input);
    expect(line({ route: "card.create", cardId: "Nubank" }).cardId).toBeUndefined();
    expect(line({ route: "transaction.record", cardId: CARD }).cardId).toBeUndefined();
    expect(line({ route: "invoice.read", month: "dezembro" }).month).toBeUndefined();
    expect(line({ route: "transaction.record", month: "2026-12" }).month).toBeUndefined();
    expect(line({ route: "card_share.invite", accepted: true }).accepted).toBeUndefined();
    expect(line({ route: "card_share.answer", accepted: "sim" }).accepted).toBeUndefined();
    expect(line({ route: "invoice.read", replayed: true }).replayed).toBeUndefined();
    expect(line({ route: "card_share.end", endReason: "Ana saiu" }).endReason).toBeUndefined();
    expect(line({ route: "card_share.cancel", endReason: "guest-left" }).endReason).toBeUndefined();
  });

  it("keeps the U7 auth, policy and account codes, never an email, a name, an id, a code or a link (NFR13.15, BR21.20)", () => {
    for (const route of [
      "auth.google",
      "auth.recovery_request",
      "auth.password_reset",
      "auth.sign_out",
      "policy.accept",
      "account.give_up",
      "account.delete",
    ]) {
      expect(sanitizeLogEntry({ route }).route).toBe(route);
    }
    for (const route of ["auth.ana@exemplo.com", "account.Ana", "policy.2026-12-v1", "account."]) {
      expect(sanitizeLogEntry({ route }).route).toBe("unknown");
    }
    const { lines, sink } = capture();
    writeLog(
      {
        ts: "2026-12-03T15:00:00.000Z",
        level: "info",
        correlationId: CORRELATION,
        route: "account.delete",
        outcome: "ok",
        durationMs: 1_234,
        email: "ana@exemplo.com",
        displayName: "Ana Souza",
        personId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
        tokenHash: "pkce_abcdef0123456789",
        link: "https://orcabeto.app/auth/recuperar?token_hash=abc",
      },
      sink,
    );
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: "2026-12-03T15:00:00.000Z",
      level: "info",
      correlationId: CORRELATION,
      route: "account.delete",
      outcome: "ok",
      durationMs: 1_234,
    });
    for (const secret of ["ana@exemplo.com", "Ana Souza", "0b1c2d3e", "pkce_", "token_hash"]) {
      expect(lines[0]).not.toContain(secret);
    }
  });

  it("never throws when the sink fails", () => {
    expect(() =>
      writeLog({ route: "api:saude" }, () => {
        throw new Error("stdout closed");
      }),
    ).not.toThrow();
  });

  it("keeps only the class name of an error, never its message", () => {
    class DatabaseUnavailableError extends Error {
      override name = "DatabaseUnavailableError";
    }
    expect(errorTypeOf(new DatabaseUnavailableError("host ana@exemplo.com"))).toBe(
      "DatabaseUnavailableError",
    );
    expect(errorTypeOf(new TypeError("x"))).toBe("TypeError");
    expect(errorTypeOf("text")).toBe("NonError");
    expect(errorTypeOf(Object.assign(new Error("x"), { name: "ana@exemplo.com" }))).toBe("Error");
  });
});
