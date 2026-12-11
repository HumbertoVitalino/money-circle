// Registry of the event subscribers wired in code, in the order of each channel's
// `x-subscribers` list (contract 5). The catalog test compares this list with
// catalog.asyncapi.yaml: every subscriber here must be listed there, and every listed
// subscriber of a unit in UNITS_WITH_SUBSCRIBERS must be here.
import { onAccountDeletedBenefits } from "@/benefits/application/on-account-deleted";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { onAccountDeleted as deleteCardsOnAccountDeleted } from "@/cards/application/on-account-deleted";
import { onMembershipEnded as endSharesOnMembershipEnded } from "@/cards/application/on-membership-ended";
import { createCardRepository } from "@/cards/infrastructure/card-repository";
import { onOrganizerCreated } from "@/categories/application/on-organizer-created";
import { onOrganizerDeleted } from "@/categories/application/on-organizer-deleted";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { onMembershipEnded as freezeSplitOnMembershipEnded } from "@/income-split/application/on-membership-ended";
import { onOrganizerDeleted as deleteIncomeSplitOnOrganizerDeleted } from "@/income-split/application/on-organizer-deleted";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { onMembershipEnded as refuseExpensesOnMembershipEnded } from "@/ledger/application/on-membership-ended";
import { onOrganizerDeleted as deleteLedgerOnOrganizerDeleted } from "@/ledger/application/on-organizer-deleted";
import { createLedgerCleanup } from "@/ledger/infrastructure/ledger-cleanup";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { onAccountActivated } from "@/organizers/application/on-account-activated";
import { onAccountDeleted } from "@/organizers/application/on-account-deleted";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { onAccountDeleted as deleteIncomeOnAccountDeleted } from "@/personal-income/application/on-account-deleted";
import { onAccountDeletedPersonalBalance } from "@/personal-balance/application/on-account-deleted";
import { createBalanceSummaryRepository } from "@/personal-balance/infrastructure/balance-summary-repository";
import { createStartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import type { PersonTx } from "@/platform/db/person-transaction";
import { onAccountDeletedSavings } from "@/savings/application/on-account-deleted";
import { createSavingsRepository } from "@/savings/infrastructure/savings-repository";
import { correlationIdFrom, reportCount } from "@/platform/log/observe";
import { createEventBus, subscribe, type EventBus, type Subscription } from "./bus";

/** Units whose subscribers are already wired in code. */
export const UNITS_WITH_SUBSCRIBERS: readonly string[] = ["U1", "U2", "U3", "U4", "U5", "U6", "U7"];

/** split.freeze: only how many months were frozen, as a number (NFR13.13). */
function reportFrozen(count: number): void {
  reportCount({
    route: "split.freeze",
    correlationId: correlationIdFrom(undefined),
    count,
    durationMs: 0,
    warnAbove: Number.MAX_SAFE_INTEGER,
  });
}

export const SUBSCRIPTIONS: readonly Subscription<PersonTx>[] = [
  // AccountActivated → creates the personal space "Pessoal" once (FR1.6, BR2.1).
  subscribe<PersonTx, "AccountActivated">(
    "AccountActivated",
    "Organizers (U1)",
    (event, { tx, publish }) =>
      onAccountActivated(event, {
        organizers: createOrganizerRepository(tx),
        memberships: createMembershipRepository(tx),
        publish,
      }),
  ),
  // OrganizerCreated → creates the default expense categories (FR3.1; intent 261206 BR4.1).
  subscribe<PersonTx, "OrganizerCreated">("OrganizerCreated", "Categories (U1)", (event, { tx }) =>
    onOrganizerCreated(event, { categories: createCategoryRepository(tx) }),
  ),
  // AccountDeleted → the person's organizers and memberships, in the order of the contract
  // (BR12.2): it publishes OrganizerDeleted and MembershipEnded in the same transaction.
  subscribe<PersonTx, "AccountDeleted">(
    "AccountDeleted",
    "Organizers (U3)",
    (event, { tx, publish }) =>
      onAccountDeleted(event, {
        organizers: createOrganizerRepository(tx),
        memberships: createMembershipRepository(tx),
        invitations: createInvitationRepository(tx),
        publish,
      }),
  ),
  // AccountDeleted → deletes the person's cards, with their shares, payments and transfers
  // (intent 261206, U5; BR2.7), after Organizers (U3) marked the account deletion, in the order of
  // ADR-018 (contract 10). The cards moved from Account to the Cards module.
  subscribe<PersonTx, "AccountDeleted">("AccountDeleted", "Cards (U5)", async (event, { tx }) => {
    await deleteCardsOnAccountDeleted(event, { cards: createCardRepository(tx) });
  }),
  // AccountDeleted → deletes the person's income sources and amounts (intent 261206, U1; BR5.4).
  // Always after Organizers: every MembershipEnded froze its split while the sources still
  // existed (ADR-018, NFR3.4).
  subscribe<PersonTx, "AccountDeleted">("AccountDeleted", "PersonalIncome (U1)", (event, { tx }) =>
    deleteIncomeOnAccountDeleted(event, { sources: createIncomeSourceRepository(tx) }),
  ),
  // AccountDeleted → deletes the person's starting wealth (intent 261206, U4; BR8.4, contract 15),
  // after Organizers and PersonalIncome, in the order of ADR-018 (NFR3.33).
  subscribe<PersonTx, "AccountDeleted">("AccountDeleted", "PersonalBalance (U4)", (event, { tx }) =>
    onAccountDeletedPersonalBalance(event, {
      summary: createBalanceSummaryRepository(tx),
      wealth: createStartingWealthRepository(tx),
    }),
  ),
  // AccountDeleted → deletes the person's savings movements and then her boxes (intent 261206,
  // U6; BR3.3, NFR2.42), right after PersonalBalance (U4), in the order of ADR-018 (NFR3.47). It
  // marks no balance.
  subscribe<PersonTx, "AccountDeleted">("AccountDeleted", "Savings (U6)", (event, { tx }) =>
    onAccountDeletedSavings(event, { savings: createSavingsRepository(tx) }),
  ),
  // AccountDeleted → deletes the person's benefit recharges and then her VR and VA (intent 261206,
  // U7; BR4.3, NFR2.49), right after Savings (U6), in the order of ADR-018 (NFR3.55). The expenses
  // paid with them stay, without the mark.
  subscribe<PersonTx, "AccountDeleted">("AccountDeleted", "Benefits (U7)", (event, { tx }) =>
    onAccountDeletedBenefits(event, { benefits: createBenefitRepository(tx) }),
  ),
  // OrganizerDeleted → deletes the categories of the organizer (BR8.3). Publish it while the
  // caller is still an active owner, before deleting the memberships and the organizer.
  subscribe<PersonTx, "OrganizerDeleted">("OrganizerDeleted", "Categories (U2)", (event, { tx }) =>
    onOrganizerDeleted(event, { categories: createCategoryRepository(tx) }),
  ),
  // OrganizerDeleted → then deletes its transactions, series and purchases (BR18.1).
  subscribe<PersonTx, "OrganizerDeleted">("OrganizerDeleted", "Ledger (U4)", (event, { tx }) =>
    deleteLedgerOnOrganizerDeleted(event, { cleanup: createLedgerCleanup(tx) }),
  ),
  // OrganizerDeleted → last, deletes its consents, preferences and frozen months (BR20.13).
  subscribe<PersonTx, "OrganizerDeleted">("OrganizerDeleted", "IncomeSplit (U6)", (event, { tx }) =>
    deleteIncomeSplitOnOrganizerDeleted(event, { split: createSplitRepository(tx) }),
  ),
  // MembershipEnded → freezes the closed ready months with the profile incomes, then deletes the
  // membership's consent and preference, in the transaction that ended it (BR2.7).
  subscribe<PersonTx, "MembershipEnded">("MembershipEnded", "IncomeSplit (U6)", (event, { tx }) =>
    freezeSplitOnMembershipEnded(event, {
      split: createSplitRepository(tx),
      onFrozen: reportFrozen,
    }),
  ),
  // MembershipEnded → then refuses every expense still waiting for that membership, in the same
  // transaction (intent 261206, U3; BR6.1, contract 10).
  subscribe<PersonTx, "MembershipEnded">("MembershipEnded", "Ledger (U3)", (event, { tx }) =>
    refuseExpensesOnMembershipEnded(event, { transactions: createTransactionRepository(tx) }),
  ),
  // MembershipEnded → last, ends the card shares that leaving the last common shared organizer
  // ends (intent 261206, U5; BR2.6, contract 10).
  subscribe<PersonTx, "MembershipEnded">("MembershipEnded", "Cards (U5)", async (event, { tx }) => {
    await endSharesOnMembershipEnded(event, { cards: createCardRepository(tx) });
  }),
];

export const eventBus: EventBus<PersonTx> = createEventBus(SUBSCRIPTIONS);
