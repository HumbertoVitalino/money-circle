import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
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
import { answerAs, recordAs, stateOf } from "../support/ownership";

// Intent 261206, U3 (NFR2.20): each new action of "de quem é" refuses another origin and a request
// without Origin before touching the database, against the local Supabase: nothing is recorded,
// changed, confirmed, refused nor decided. With the app's own origin the same actions work, so the
// refusal comes from the origin and not from the input.
const admin = adminSql();
const appServer = appServerSql();
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

afterAll(async () => {
  await closeDatabase();
});

const identityOf = (member: SplitMember): Identity => ({
  personId: member.person.id,
  sessionId: member.person.sessionId,
  verifiedEmail: member.person.email,
  displayName: member.person.name,
});

const deps = (member: SplitMember, origin: string | null = ORIGIN) => ({
  meta: { origin, address: `test-${randomUUID()}`, correlationId: randomUUID() },
  identity: identityOf(member),
});

async function arranged() {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  const [ana, beto] = casa.members as [SplitMember, SplitMember];
  const named = { ownership: "member" as const, owner: beto.membershipId };
  const split = await recordAs(appServer, admin, casa, ana);
  const pending = await recordAs(appServer, admin, casa, ana, named);
  const refused = await recordAs(appServer, admin, casa, ana, named);
  await answerAs(appServer, beto, "transaction", refused, "refused", 0);
  return { casa, ana, beto, split, pending, refused };
}

function expensesOf(organizerId: string) {
  return admin<{ count: number }[]>`
    select count(*)::int as count from app.transaction where organizer_id = ${organizerId}`;
}

describe("another origin and no Origin in the actions of U3 (NFR2.20)", () => {
  it("refuses record with ownership, change, confirm, refuse and decide, with no effect", async () => {
    const { casa, ana, beto, split, pending, refused } = await arranged();
    const before = {
      split: await stateOf(admin, "transaction", split),
      pending: await stateOf(admin, "transaction", pending),
      refused: await stateOf(admin, "transaction", refused),
      count: await expensesOf(casa.organizerId),
    };
    for (const origin of ["https://evil.example", null]) {
      const answers = await Promise.all([
        handleRecordTransaction(
          {
            organizerId: casa.organizerId,
            amountCents: 4_321,
            categoryId: casa.categoryId,
            idempotencyKey: randomUUID(),
            ownership: { ownership: "member", ownerMembershipId: beto.membershipId },
          },
          deps(ana, origin),
        ),
        handleChangeOwnership(
          {
            organizerId: casa.organizerId,
            transactionId: split,
            ownership: { ownership: "author", ownerMembershipId: null },
          },
          deps(ana, origin),
        ),
        handleConfirmExpense(
          { organizerId: casa.organizerId, transactionId: pending, revision: 0 },
          deps(beto, origin),
        ),
        handleRefuseExpense(
          { organizerId: casa.organizerId, transactionId: pending, revision: 0 },
          deps(beto, origin),
        ),
        handleDecideRefused(
          { organizerId: casa.organizerId, transactionId: refused, decision: "split" },
          deps(ana, origin),
        ),
      ]);
      for (const answer of answers) {
        expect(answer, String(origin)).toMatchObject({ ok: false, kind: "forbidden" });
      }
    }
    expect({
      split: await stateOf(admin, "transaction", split),
      pending: await stateOf(admin, "transaction", pending),
      refused: await stateOf(admin, "transaction", refused),
      count: await expensesOf(casa.organizerId),
    }).toEqual(before);
  });

  it("with the app's origin, the same actions work (the refusal above is the origin's)", async () => {
    const { casa, ana, beto, split, pending, refused } = await arranged();
    expect(
      await handleChangeOwnership(
        {
          organizerId: casa.organizerId,
          transactionId: split,
          ownership: { ownership: "author", ownerMembershipId: null },
        },
        deps(ana),
      ),
    ).toMatchObject({ ok: true });
    expect(
      await handleConfirmExpense(
        { organizerId: casa.organizerId, transactionId: pending, revision: 0 },
        deps(beto),
      ),
    ).toMatchObject({ ok: true });
    expect(
      await handleDecideRefused(
        { organizerId: casa.organizerId, transactionId: refused, decision: "split" },
        deps(ana),
      ),
    ).toMatchObject({ ok: true });
    expect((await stateOf(admin, "transaction", split)).ownership).toBe("author");
    expect((await stateOf(admin, "transaction", pending)).status).toBe("confirmed");
    expect((await stateOf(admin, "transaction", refused)).ownership).toBe("split");
  });
});
