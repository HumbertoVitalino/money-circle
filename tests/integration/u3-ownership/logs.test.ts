import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRecordTransaction } from "@/app/(app)/app-handlers";
import {
  handleChangeOwnership,
  handleConfirmExpense,
  handleDecideRefused,
  handleRefuseExpense,
} from "@/app/(app)/ledger-handlers";
import type { Identity } from "@/platform/auth/identity";
import { closeDatabase } from "@/platform/db/client";
import { adminSql, appServerSql } from "../support/db";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";

// Intent 261206, U3 (AC7.1.4; NFR7.12, NFR7.13, NFR7.15): recording "Só de [nome]", confirming,
// refusing, changing "de quem é" and deciding a refused expense through the real handlers against
// the local Supabase write only the three codes (transaction.ownership, transaction.confirm,
// transaction.refuse) and the outcome in the logs and in the metrics: never an amount, a
// description, a name, a revision nor an identifier, and never "unknown" nor the code of U6.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";
const AMOUNT = 734_219;
const AMOUNT_TEXTS = ["734219", "7.342,19", "7342,19"];
const DESCRIPTION = "Conserto da geladeira da Lia";
const CODES = ["transaction.ownership", "transaction.confirm", "transaction.refuse"];

const identityOf = (member: SplitMember): Identity => ({
  personId: member.person.id,
  sessionId: member.person.sessionId,
  verifiedEmail: member.person.email,
  displayName: member.person.name,
});
const deps = (identity: Identity) => ({
  meta: { origin: ORIGIN, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity,
});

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

describe("logs and metrics of de quem é (AC7.1.4, NFR7.12)", () => {
  it("write only the three codes and the outcome, with no amount, description, name, revision nor id", async () => {
    const casa = await arrangeSplitCasa(appServer, admin, ["Lia", "Otto"]);
    const [lia, otto] = casa.members as [SplitMember, SplitMember];
    const named = { ownership: "member" as const, ownerMembershipId: otto.membershipId };
    const record = async () => {
      const recorded = await handleRecordTransaction(
        {
          organizerId: casa.organizerId,
          amountCents: AMOUNT,
          categoryId: casa.categoryId,
          idempotencyKey: randomUUID(),
          description: DESCRIPTION,
          ownership: named,
        },
        deps(identityOf(lia)),
      );
      if (!recorded.ok) throw new Error(`setup failed: ${recorded.message}`);
      return recorded.value.transactionId;
    };
    const confirmed = await record();
    const refused = await record();
    lines = [];

    const target = (transactionId: string) => ({ organizerId: casa.organizerId, transactionId });
    expect(
      await handleConfirmExpense({ ...target(confirmed), revision: 0 }, deps(identityOf(otto))),
    ).toMatchObject({ ok: true });
    expect(
      await handleRefuseExpense({ ...target(refused), revision: 0 }, deps(identityOf(otto))),
    ).toMatchObject({ ok: true });
    // A second answer is a CONFLICT, logged as such (NFR7.15).
    expect(
      await handleRefuseExpense({ ...target(confirmed), revision: 0 }, deps(identityOf(otto))),
    ).toMatchObject({ ok: false, kind: "conflict" });
    expect(
      await handleDecideRefused({ ...target(refused), decision: "split" }, deps(identityOf(lia))),
    ).toMatchObject({ ok: true });
    expect(
      await handleChangeOwnership(
        { ...target(confirmed), ownership: { ownership: "author", ownerMembershipId: null } },
        deps(identityOf(lia)),
      ),
    ).toMatchObject({ ok: true });

    const logged = lines
      .filter((line) => line.startsWith("{"))
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(logged.map((l) => [l.route, l.outcome])).toEqual([
      ["transaction.confirm", "ok"],
      ["transaction.refuse", "ok"],
      ["transaction.refuse", "CONFLICT"],
      ["transaction.ownership", "ok"],
      ["transaction.ownership", "ok"],
    ]);
    const written = lines.join("");
    for (const secret of [
      ...AMOUNT_TEXTS,
      DESCRIPTION,
      "Lia",
      "Otto",
      casa.organizerId,
      confirmed,
      refused,
      otto.membershipId,
      "revision",
      "unknown",
      "transaction.split_mode",
    ]) {
      expect(written, secret).not.toContain(secret);
    }

    // The metric keeps only the code, the outcome and the duration (written after the answer).
    await new Promise((resolve) => setTimeout(resolve, 500));
    const metrics = await admin<{ route: string; outcome: string }[]>`
      select distinct route, outcome from private.request_metric
      where route = any(${CODES})`;
    expect(metrics).toEqual(
      expect.arrayContaining([
        { route: "transaction.confirm", outcome: "ok" },
        { route: "transaction.refuse", outcome: "ok" },
        { route: "transaction.refuse", outcome: "CONFLICT" },
        { route: "transaction.ownership", outcome: "ok" },
      ]),
    );
  });
});
