import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { createCardsPort } from "@/cards/application/cards-port";
import { createCardRepository } from "@/cards/infrastructure/card-repository";
import { createCardShareRepository } from "@/cards/infrastructure/card-share-repository";
import { createInvoiceRecordRepository } from "@/cards/infrastructure/invoice-record-repository";
import { createInvoiceRepository } from "@/cards/infrastructure/invoice-repository";
import { createCategoriesPort } from "@/categories/application/categories-port";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { editPurchase, editTransaction } from "@/ledger/application/edit-transaction";
import { type LedgerDeps, recordTransaction } from "@/ledger/application/record-transaction";
import { createInstallmentPurchaseRepository } from "@/ledger/infrastructure/installment-purchase-repository";
import { createRecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeCard,
  arrangePurchase,
  arrangeSeries,
  currentMonth,
  ensureAs,
  installmentsOf,
  occurrencesOf,
  shiftMonth,
} from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// NFR9.18: recording and editing a purchase, and "este e os próximos", write everything or
// nothing. A failure is forced in the middle of each use case, inside the person's transaction;
// the rollback leaves no installment behind and no series half changed.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let month: string;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  month = await currentMonth(admin);
});

afterAll(async () => {
  await closeDatabase();
});

class ForcedFailure extends Error {}

/** The real dependencies over the person's transaction, with `override` applied on top. */
function depsOver(tx: PersonTx, override: (deps: Required<LedgerDeps>) => void): LedgerDeps {
  const organizers = createOrganizersPort({
    personId: ana.id,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
    invitations: createInvitationRepository(tx),
  });
  const deps: Required<LedgerDeps> = {
    organizers,
    categories: createCategoriesPort({ organizers, categories: createCategoryRepository(tx) }),
    transactions: createTransactionRepository(tx),
    series: createRecurringSeriesRepository(tx),
    purchases: createInstallmentPurchaseRepository(tx),
    // Intent 261206, U5: the closing day comes from CardsPortV1.
    cards: createCardsPort({
      personId: ana.id,
      cards: createCardRepository(tx),
      shares: createCardShareRepository(tx),
      invoices: createInvoiceRepository(tx),
      records: createInvoiceRecordRepository(tx),
    }),
    // Intent 261206, U7: the "Pago com" is checked against BenefitsPortV1.
    benefits: createBenefitsPort({ repository: createBenefitRepository(tx) }),
    now: () => new Date(),
    newId: randomUUID,
  };
  override(deps);
  return deps;
}

async function expectForcedFailure(work: Promise<unknown>) {
  await expect(work).rejects.toBeDefined();
}

describe("everything or nothing (NFR9.18)", () => {
  it("recording a purchase that fails after its installments leaves nothing", async () => {
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    const key = randomUUID();
    await expectForcedFailure(
      withPersonTransaction(ana, (tx) =>
        recordTransaction(
          {
            organizerId: ana.space.organizerId,
            amountCents: 240_000,
            categoryId: ana.space.expenseCategoryId,
            idempotencyKey: key,
            installments: { cardId, count: 24 },
          },
          depsOver(tx, (deps) => {
            deps.purchases.findWithInstallments = async () => {
              throw new ForcedFailure();
            };
          }),
        ),
      ),
    );
    expect(
      await admin`select 1 from app.installment_purchase where idempotency_key = ${key}`,
    ).toHaveLength(0);
    expect(
      await admin`select 1 from app.transaction t
                  left join app.installment_purchase p on p.id = t.installment_purchase_id
                  where t.installment_purchase_id is not null and p.id is null`,
    ).toHaveLength(0);
  });

  it("editing a purchase that fails after deleting its installments keeps the old ones", async () => {
    const cardId = await arrangeCard(appServer, ana, { closingDay: 5 });
    const purchaseId = await arrangePurchase(appServer, ana, {
      organizerId: ana.space.organizerId,
      authorMembershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
      cardId,
      closingDay: 5,
      totalAmountCents: 150_000,
      installmentCount: 10,
      purchasedOn: `${month}-02`,
    });
    const before = await installmentsOf(admin, purchaseId);
    await expectForcedFailure(
      withPersonTransaction(ana, (tx) =>
        editPurchase(
          {
            organizerId: ana.space.organizerId,
            purchaseId,
            totalAmountCents: 10_000,
            installmentCount: 3,
            purchasedOn: `${month}-02`,
            categoryId: ana.space.expenseCategoryId,
            description: null,
          },
          depsOver(tx, (deps) => {
            const real = deps.purchases.writeInstallments;
            deps.purchases.writeInstallments = async (id) => {
              await real(id);
              throw new ForcedFailure();
            };
          }),
        ),
      ),
    );
    expect(await installmentsOf(admin, purchaseId)).toEqual(before);
    const [purchase] = await admin`select total_amount_cents, installment_count
                                   from app.installment_purchase where id = ${purchaseId}`;
    expect(purchase).toEqual({ total_amount_cents: 150_000, installment_count: 10 });
  });

  it("este e os próximos that fails after changing the series leaves the series and the occurrences as they were", async () => {
    const seriesId = await arrangeSeries(admin, {
      organizerId: ana.space.organizerId,
      authorMembershipId: ana.space.membershipId,
      categoryId: ana.space.expenseCategoryId,
      startMonth: shiftMonth(month, -3),
      amountCents: 200_000,
    });
    await ensureAs(appServer, ana, ana.space.organizerId, month);
    const before = await occurrencesOf(admin, seriesId);
    const [middle] = await admin`select id from app.transaction
                                 where recurring_series_id = ${seriesId}
                                   and occurrence_month = ${shiftMonth(month, -1)}`;
    await expectForcedFailure(
      withPersonTransaction(ana, (tx) =>
        editTransaction(
          {
            organizerId: ana.space.organizerId,
            transactionId: middle!.id as string,
            amountCents: 210_000,
            categoryId: ana.space.expenseCategoryId,
            occurredOn: `${shiftMonth(month, -1)}-15`,
            description: null,
            scope: "forward",
          },
          depsOver(tx, (deps) => {
            const real = deps.series.updateOccurrencesFrom;
            deps.series.updateOccurrencesFrom = async (...args) => {
              await real(...args);
              throw new ForcedFailure();
            };
          }),
        ),
      ),
    );
    expect(await occurrencesOf(admin, seriesId)).toEqual(before);
    const [series] = await admin`select amount_cents, day_of_month from app.recurring_series
                                 where id = ${seriesId}`;
    expect(series).toEqual({ amount_cents: 200_000, day_of_month: 10 });
  });
});
