import type { FreezeReason } from "@/income-split/domain/month-split";
import type { ConfirmationStatus, Ownership } from "@/ledger/domain/ownership";
import { createInMemoryStore, type InMemoryStore } from "@/testing/in-memory";
import type { Sql } from "./db";

// Intent 261206, U4 (NFR8.8): copies a scene arranged in the local Supabase into a fresh in-memory
// store, row by row, so the same scene runs over the doubles of src/testing/in-memory.ts and over
// the restricted functions. Read by the migration owner; only the rows of the given people and
// organizers. The store's clock is the database's `now()`.

export async function mirrorStore(
  admin: Sql,
  people: string[],
  organizers: string[],
): Promise<InMemoryStore> {
  const store = createInMemoryStore();
  const [clock] = await admin<{ now: Date }[]>`select now() as now`;
  const now = clock!.now;
  store.now = () => now;

  store.profiles = (
    await admin<{ person_id: string; display_name: string; email: string; created_at: Date }[]>`
      select person_id, display_name, email, created_at from app.user_profile
      where person_id = any(${people}::uuid[])`
  ).map((p) => ({
    personId: p.person_id,
    displayName: p.display_name,
    email: p.email,
    activatedAt: p.created_at,
    createdAt: p.created_at,
    welcomeDeferredAt: null,
    // Intent 261220 (FR1.2, FR5.4): the two new columns of app.user_profile, empty by default.
    usageMode: null,
    firstStepsDismissedAt: null,
  }));

  store.organizers = (
    await admin<
      {
        id: string;
        name: string;
        kind: "personal" | "shared";
        owner: string | null;
        created_at: Date;
      }[]
    >`
      select id, name, kind, personal_owner_id as owner, created_at from app.organizer
      where id = any(${organizers}::uuid[])`
  ).map((o) => ({
    id: o.id,
    name: o.name,
    kind: o.kind,
    personalOwnerId: o.owner,
    createdAt: o.created_at,
  }));

  store.memberships = (
    await admin<
      {
        id: string;
        organizer_id: string;
        person_id: string | null;
        display_name: string | null;
        role: "owner" | "member";
        status: "active" | "ended";
        joined_at: Date;
        joined_month: string;
        ended_at: Date | null;
      }[]
    >`
      select id, organizer_id, person_id, display_name, role, status, joined_at,
             to_char(joined_at at time zone 'America/Sao_Paulo', 'YYYY-MM') as joined_month,
             ended_at
      from app.membership where organizer_id = any(${organizers}::uuid[])`
  ).map((m) => ({
    id: m.id,
    organizerId: m.organizer_id,
    personId: m.person_id,
    displayName: m.display_name,
    role: m.role,
    status: m.status,
    joinedAt: m.joined_at,
    joinedMonth: m.joined_month,
    endedAt: m.ended_at,
    lastUsedAt: null,
  }));

  store.membershipExits = (
    await admin<
      { membership_id: string; person_id: string; organizer_id: string; ended: string }[]
    >`
      select membership_id, person_id, organizer_id, to_char(ended_month, 'YYYY-MM') as ended
      from app.membership_exit where organizer_id = any(${organizers}::uuid[])`
  ).map((e) => ({
    membershipId: e.membership_id,
    personId: e.person_id,
    organizerId: e.organizer_id,
    endedMonth: e.ended,
  }));

  store.transactions = (
    await admin<
      {
        id: string;
        organizer_id: string;
        amount_cents: number;
        category_id: string;
        occurred_on: string;
        author: string;
        created_at: string;
        ownership: Ownership | null;
        owner: string | null;
        status: ConfirmationStatus | null;
        revision: number;
        card_id: string | null;
        invoice_month: string | null;
        benefit: string | null;
        benefit_kind: "vr" | "va" | null;
      }[]
    >`
      select t.id, t.organizer_id, t.amount_cents, t.category_id,
             to_char(t.occurred_on, 'YYYY-MM-DD') as occurred_on, t.author_membership_id as author,
             t.created_at::text as created_at, t.ownership, t.owner_membership_id as owner,
             t.confirmation_status as status, t.confirmation_revision as revision,
             t.card_id, t.invoice_month, t.paid_with_benefit_id as benefit,
             b.kind as benefit_kind
      from app.transaction t left join app.benefit b on b.id = t.paid_with_benefit_id
      where t.organizer_id = any(${organizers}::uuid[])`
  ).map((t) => ({
    transactionId: t.id,
    organizerId: t.organizer_id,
    kind: "expense" as const,
    amountCents: t.amount_cents,
    categoryId: t.category_id,
    occurredOn: t.occurred_on,
    description: null,
    authorMembershipId: t.author,
    idempotencyKey: null,
    createdAt: t.created_at,
    recurringSeriesId: null,
    occurrenceMonth: null,
    installmentPurchaseId: null,
    installmentNumber: null,
    installmentCount: null,
    ownership: t.ownership,
    ownerMembershipId: t.owner,
    confirmationStatus: t.status,
    confirmationAnsweredAt: null,
    confirmationRevision: t.revision,
    ownerEnded: false,
    // Intent 261206, U5: the card of the purchase and its invoice month.
    cardId: t.card_id,
    invoiceMonth: t.invoice_month,
    // Intent 261206, U7 (NFR3.50): the "Pago com" mark, raw, as the store holds it.
    paidWithBenefit:
      t.benefit !== null && t.benefit_kind !== null
        ? { benefitId: t.benefit, kind: t.benefit_kind }
        : null,
  }));

  // Intent 261206, U7: the benefits of the people and their recharges.
  store.benefits = (
    await admin<
      {
        id: string;
        person_id: string;
        kind: "vr" | "va";
        name: string;
        archived: boolean;
      }[]
    >`
      select id, person_id, kind, name, archived_at is not null as archived from app.benefit
      where person_id = any(${people}::uuid[]) order by created_at, id`
  ).map((b, index) => ({
    benefitId: b.id,
    personId: b.person_id,
    kind: b.kind,
    name: b.name,
    archived: b.archived,
    createdAt: index,
  }));
  store.benefitRecharges = (
    await admin<
      {
        id: string;
        benefit_id: string;
        person_id: string;
        cents: string;
        recharged_on: string;
        key: string;
      }[]
    >`
      select id, benefit_id, person_id, amount_cents::text as cents,
             to_char(recharged_on, 'YYYY-MM-DD') as recharged_on, idempotency_key as key
      from app.benefit_recharge where person_id = any(${people}::uuid[])
      order by created_at, id`
  ).map((r, index) => ({
    rechargeId: r.id,
    benefitId: r.benefit_id,
    personId: r.person_id,
    amountCents: Number(r.cents),
    rechargedOn: r.recharged_on,
    idempotencyKey: r.key,
    createdAt: index,
  }));

  // Intent 261206, U5 (NFR8.11): the cards of the people, their shares, payments and transfers.
  store.cards = (
    await admin<
      {
        id: string;
        person_id: string;
        name: string;
        closing_day: number;
        archived_at: Date | null;
        created_at: Date;
      }[]
    >`
      select id, person_id, name, closing_day, archived_at, created_at from app.card
      where person_id = any(${people}::uuid[])`
  ).map((c) => ({
    cardId: c.id,
    personId: c.person_id,
    name: c.name,
    closingDay: c.closing_day,
    archivedAt: c.archived_at,
    createdAt: c.created_at,
  }));
  const cardIds = store.cards.map((c) => c.cardId);
  store.cardShares = (
    await admin<
      {
        id: string;
        card_id: string;
        owner_person_id: string;
        guest_person_id: string | null;
        status: "invited" | "active" | "refused" | "cancelled" | "ended";
        end_reason:
          "owner-stopped" | "guest-left" | "no-shared-organizer" | "account-deleted" | null;
        invited: number;
      }[]
    >`
      select id, card_id, owner_person_id, guest_person_id, status, end_reason,
             extract(epoch from invited_at)::float8 as invited
      from app.card_share where card_id = any(${cardIds}::uuid[])`
  ).map((s) => ({
    id: s.id,
    cardId: s.card_id,
    ownerPersonId: s.owner_person_id,
    guestPersonId: s.guest_person_id,
    status: s.status,
    endReason: s.end_reason,
    invitedAt: Number(s.invited),
  }));
  store.invoicePayments = (
    await admin<
      {
        id: string;
        card_id: string;
        invoice_month: string;
        amount_cents: string;
        paid_on: string;
        recorded_by: string;
        idempotency_key: string;
        created: number;
      }[]
    >`
      select id, card_id, invoice_month, amount_cents::text as amount_cents,
             to_char(paid_on, 'YYYY-MM-DD') as paid_on, recorded_by_person_id as recorded_by,
             idempotency_key, extract(epoch from created_at)::float8 as created
      from app.invoice_payment where card_id = any(${cardIds}::uuid[])`
  ).map((p) => ({
    id: p.id,
    cardId: p.card_id,
    invoiceMonth: p.invoice_month,
    amountCents: Number(p.amount_cents),
    paidOn: p.paid_on,
    recordedByPersonId: p.recorded_by,
    idempotencyKey: p.idempotency_key,
    createdAt: Number(p.created),
  }));
  store.invoiceTransfers = (
    await admin<
      {
        id: string;
        card_id: string;
        invoice_month: string;
        guest: string | null;
        amount_cents: string;
        transferred_on: string;
        recorded_by: string | null;
        idempotency_key: string;
        created: number;
      }[]
    >`
      select id, card_id, invoice_month, guest_person_id as guest,
             amount_cents::text as amount_cents,
             to_char(transferred_on, 'YYYY-MM-DD') as transferred_on,
             recorded_by_person_id as recorded_by, idempotency_key,
             extract(epoch from created_at)::float8 as created
      from app.invoice_transfer where card_id = any(${cardIds}::uuid[])`
  ).map((x) => ({
    id: x.id,
    cardId: x.card_id,
    invoiceMonth: x.invoice_month,
    guestPersonId: x.guest,
    amountCents: Number(x.amount_cents),
    transferredOn: x.transferred_on,
    recordedByPersonId: x.recorded_by,
    idempotencyKey: x.idempotency_key,
    createdAt: Number(x.created),
  }));

  store.incomeSettings = (
    await admin<
      {
        membership_id: string;
        organizer_id: string;
        visibility: "proportion" | "amount";
        accepted: Date;
      }[]
    >`
      select membership_id, organizer_id, visibility, consent_accepted_at as accepted
      from app.income_sharing_settings where organizer_id = any(${organizers}::uuid[])`
  ).map((s) => ({
    membershipId: s.membership_id,
    organizerId: s.organizer_id,
    visibility: s.visibility,
    consentAcceptedAt: s.accepted,
  }));

  // The bigint columns arrive as text from postgres.js: they are read as text and converted, so
  // the doubles receive numbers as the repositories do (centsFromDb).
  const snapshots = await admin<
    {
      id: string;
      organizer_id: string;
      month: string;
      total: string;
      frozen_at: Date;
      reason_membership_id: string;
      reason: FreezeReason;
    }[]
  >`
    select id, organizer_id, month, split_total_cents::text as total, frozen_at,
           reason_membership_id, reason
    from app.split_snapshot where organizer_id = any(${organizers}::uuid[])`;
  const shares = await admin<
    { snapshot_id: string; membership_id: string; bp: number; cents: string }[]
  >`
    select snapshot_id, membership_id, proportion_basis_points as bp, share_cents::text as cents
    from app.split_snapshot_share
    where snapshot_id = any(${snapshots.map((s) => s.id)}::uuid[])`;
  store.snapshots = snapshots.map((s) => ({
    organizerId: s.organizer_id,
    month: s.month,
    splitTotalCents: Number(s.total),
    frozenAt: s.frozen_at.toISOString(),
    reasonMembershipId: s.reason_membership_id,
    reason: s.reason,
    shares: shares
      .filter((x) => x.snapshot_id === s.id)
      .map((x) => ({
        membershipId: x.membership_id,
        proportionBasisPoints: x.bp,
        shareCents: Number(x.cents),
      })),
  }));

  const sources = await admin<
    { id: string; person_id: string; name: string; start: string; end: string | null }[]
  >`
    select id, person_id, name, to_char(start_month, 'YYYY-MM') as start,
           to_char(end_month, 'YYYY-MM') as end
    from app.income_source where person_id = any(${people}::uuid[])
    order by created_at, id`;
  store.incomeSources = sources.map((s, index) => ({
    sourceId: s.id,
    personId: s.person_id,
    name: s.name,
    startMonth: s.start,
    endMonth: s.end,
    createdAt: index,
  }));
  const ids = sources.map((s) => s.id);
  store.incomeAmounts = (
    await admin<{ source_id: string; from: string; cents: string }[]>`
      select source_id, to_char(from_month, 'YYYY-MM') as from, amount_cents::text as cents
      from app.income_source_amount where source_id = any(${ids}::uuid[])`
  ).map((a) => ({ sourceId: a.source_id, fromMonth: a.from, amountCents: Number(a.cents) }));
  store.incomeAdjustments = (
    await admin<{ source_id: string; month: string; cents: string }[]>`
      select source_id, to_char(month, 'YYYY-MM') as month, amount_cents::text as cents
      from app.income_source_adjustment where source_id = any(${ids}::uuid[])`
  ).map((a) => ({ sourceId: a.source_id, month: a.month, amountCents: Number(a.cents) }));

  store.incomeOneOffs = (
    await admin<
      {
        id: string;
        person_id: string;
        received_on: string;
        cents: string;
        description: string;
        key: string;
      }[]
    >`
      select id, person_id, to_char(received_on, 'YYYY-MM-DD') as received_on,
             amount_cents::text as cents, description, idempotency_key as key
      from app.income_one_off where person_id = any(${people}::uuid[])
      order by created_at, id`
  ).map((o, index) => ({
    oneOffId: o.id,
    personId: o.person_id,
    receivedOn: o.received_on,
    amountCents: Number(o.cents),
    description: o.description,
    idempotencyKey: o.key,
    createdAt: index,
  }));

  store.startingWealth = (
    await admin<{ person_id: string; cents: string; start: string }[]>`
      select person_id, amount_cents::text as cents, to_char(start_month, 'YYYY-MM') as start
      from app.starting_wealth where person_id = any(${people}::uuid[])`
  ).map((w) => ({ personId: w.person_id, amountCents: Number(w.cents), startMonth: w.start }));

  return store;
}

/**
 * ADR-012: copies the scene again into an existing store, keeping its stored summary, its marks and
 * what its invalidation already saw, so the doubles invalidate exactly the rows that changed in the
 * database since the last copy (syncBalanceInvalidation).
 */
export async function refreshMirror(
  store: InMemoryStore,
  admin: Sql,
  people: string[],
  organizers: string[],
): Promise<void> {
  const fresh = await mirrorStore(admin, people, organizers);
  const { balanceSummary, balanceDirtyLog, balanceDirtySeq, balanceShadow } = store;
  Object.assign(store, fresh, { balanceSummary, balanceDirtyLog, balanceDirtySeq, balanceShadow });
}
