"use client";

// The edit screen (T6, F3): any active member changes and deletes a transaction (FR6.4). A single
// one (BR14.5, BR14.6); an occurrence, asking "Só este mês" or "Este e os próximos" before saving
// and before deleting (BR15.3, BR15.4, BR15.7); an installment opens the whole purchase, whose
// changes and deletion apply to every installment (BR17.6, BR17.7). "Salvar" stays disabled
// while nothing changed; leaving with changes asks "Descartar alterações?". A failure keeps what
// was typed and offers "Tentar de novo" (NFR9.20); the dialogs give the focus back (NFR8.4).
// Intent 261206, U3: "De quem é" (OwnershipChoice) replaces the "Dividida / Individual" of U6 on
// an expense of a shared organizer, with the warning of reconfirmation (BR3.4); a choice changed
// alone is saved by its own action. On top, the named person answers a pending expense with
// [Confirmar] and [Recusar], at the revision she read, and the author decides a refused one with
// [Fica só minha], [Dividir] and [Apagar] (BR9.2, BR4.1); in a series, "só este mês" or "este e
// os próximos" (BR5.3). Recusar and Apagar ask first; the result is said in a Toast and in an
// aria-live region. Intent 261209: in a purchase, "Valor total | Valor da parcela" (FR4.1, FR4.2;
// the total is still what is sent), and the scope dialog capped to the visible area (FR2).
// Intent 261206, U7 (F5; BR2.1, BR2.2, BR2.4): "Pago com" for the author, outside a purchase;
// with a benefit, "De quem é" is locked in Só minha in a shared organizer, and an occurrence
// saved "Este e os próximos" carries the mark to the series.
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useId, useMemo, useRef, useState } from "react";
import type { EditScreenData } from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import { shortMonth, totalFromInstallment } from "@/ledger/domain/installment-rules";
import {
  needsReconfirm,
  optionKey,
  type OwnershipChoice as Choice,
  type OwnershipOption,
  ownershipOptions,
} from "@/ledger/domain/ownership";
import { formatBRL } from "@/shared-kernel/format-brl";
import { normalizeAmountInput } from "@/shared-kernel/amount-input";
import { addMonths, dateInMonth, dayOfDate, monthOfDate } from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { OwnershipChoice } from "@/ui-kit/OwnershipChoice/OwnershipChoice";
import { type PaidWithOption, PaidWithField } from "@/ui-kit/PaidWithField/PaidWithField";
import { paidWithMark } from "@/ui-kit/TransactionRow/TransactionRow";
import { kindLabel } from "@/benefits/domain/benefit";
import type { AmountMode } from "@/ui-kit/QuickAdd/form-context";
import { AmountModeChoice, DescriptionField } from "@/ui-kit/QuickAdd/sections";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { LEDGER_TOASTS, REFUSE_CONFIRMATION, SAVE_FAILED, memberGoneMessage } from "../../messages";

type Scope = "only" | "forward";
type Deleted = ActionResult<{ deleted: DeletedWhat; count: number }>;
type Answer = (input: {
  organizerId: string;
  transactionId: string;
  revision: number;
}) => Promise<ActionResult<TransactionItem>>;

/**
 * BR1.4: the options of the edit screen, from the viewer's point of view; a stored "Só de [nome]"
 * whose membership has ended stays listed, so the saved choice is shown.
 */
export function editOptions(data: EditScreenData): OwnershipOption[] {
  const o = data.ownership;
  if (!o || !data.people) return [];
  const options = ownershipOptions({
    viewerMembershipId: data.people.viewerMembershipId,
    author: { membershipId: o.authorMembershipId, name: o.authorName },
    activeMembers: data.people.activeMembers,
  });
  if (
    o.ownership === "member" &&
    o.ownerMembershipId &&
    !options.some((option) => option.choice.ownerMembershipId === o.ownerMembershipId)
  ) {
    options.push({
      key: optionKey({ ownership: "member", ownerMembershipId: o.ownerMembershipId }),
      label: `Só de ${o.ownerName ?? "ex-membro"}`,
      choice: { ownership: "member", ownerMembershipId: o.ownerMembershipId },
      name: o.ownerName,
      asksConfirmation: false,
    });
  }
  return options;
}

/** Intent 261206, U7 (BR2.2): Só minha, the only choice of an expense paid with a benefit. */
const MINE: Choice = { ownership: "author", ownerMembershipId: null };

/**
 * Intent 261206, U7 (F5.1): the options of "Pago com" in the edit screen: her active benefits and,
 * when the expense was paid with one already archived, that one, so the saved choice is shown.
 */
export function paidWithOptions(data: EditScreenData): PaidWithOption[] {
  const options: PaidWithOption[] = (data.benefits ?? []).map((b) => ({
    benefitId: b.benefitId,
    kind: b.kind,
    name: b.name,
    balanceCents: b.balanceCents,
  }));
  const current = data.editable.transaction.paidWithBenefit;
  if (current && current !== "other" && !options.some((o) => o.benefitId === current.benefitId)) {
    options.push({
      benefitId: current.benefitId,
      kind: current.kind,
      name: kindLabel(current.kind),
    });
  }
  return options;
}

export interface EditScreenProps {
  data: EditScreenData;
  today: string;
  editAction: (input: {
    organizerId: string;
    transactionId: string;
    amountCents: number;
    categoryId: string;
    occurredOn: string;
    description: string | null;
    scope?: Scope;
    ownership?: Choice;
    /** Intent 261206, U7 (F5): sent only when "Pago com" changed; null is "Conta ou cartão". */
    paidWithBenefitId?: string | null;
  }) => Promise<ActionResult<TransactionItem>>;
  /** Intent 261206, U3: "De quem é" changed alone (transaction.ownership). */
  ownershipAction?: (input: {
    organizerId: string;
    transactionId: string;
    ownership: Choice;
    scope?: Scope;
  }) => Promise<ActionResult<TransactionItem>>;
  /** Intent 261206, U3 (BR2.3, BR2.4): the named person's answers. */
  confirmAction?: Answer;
  refuseAction?: Answer;
  /** Intent 261206, U3 (BR4.1): the author's decision on a refused expense. */
  decideRefusedAction?: (input: {
    organizerId: string;
    transactionId: string;
    decision: "author" | "split";
    scope?: Scope;
  }) => Promise<ActionResult<TransactionItem>>;
  editPurchaseAction: (input: {
    organizerId: string;
    purchaseId: string;
    totalAmountCents: number;
    installmentCount: number;
    purchasedOn: string;
    categoryId: string;
    description: string | null;
    cardId?: string | null;
    ownership?: Choice;
  }) => Promise<ActionResult<PurchaseSummary>>;
  deleteAction: (input: {
    organizerId: string;
    transactionId: string;
    scope?: Scope;
  }) => Promise<Deleted>;
  deletePurchaseAction: (input: { organizerId: string; transactionId: string }) => Promise<Deleted>;
}

/** The amount field's text for integer cents: 210000 → "2.100,00" (integer arithmetic). */
export function centsToInput(cents: number): string {
  const centavos = cents % 100;
  const reais = (cents - centavos) / 100;
  return normalizeAmountInput(`${reais},${String(centavos).padStart(2, "0")}`);
}

/**
 * Intent 261209 (FR4.1, NFR5): the value of each installment shown for a total, rounded down in
 * integer cents; the rest goes to the last installment, as the database splits it (splitCents).
 */
export function installmentShare(
  totalCents: number,
  count: number,
): { cents: number; rest: number } {
  if (!Number.isSafeInteger(totalCents) || !Number.isInteger(count) || count < 1) {
    return { cents: 0, rest: 0 };
  }
  const rest = totalCents % count;
  return { cents: (totalCents - rest) / count, rest };
}

function maxDate(today: string): string {
  return dateInMonth(addMonths(monthOfDate(today), 12), dayOfDate(today));
}

function dayMonthOf(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));
}

const SELECT =
  "h-11 rounded-md border border-input bg-card px-3 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
const COUNTS = Array.from({ length: 23 }, (_, i) => i + 2);

function messageOf(result: { message: string; correlationId?: string }): string {
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

export function EditScreen(props: EditScreenProps) {
  const { data, today } = props;
  const { editable, organizer } = data;
  const tx = editable.transaction;
  const purchase = editable.type === "installment" ? editable.purchase : null;
  const router = useRouter();
  const dateId = useId();
  const categoryId = useId();
  const countId = useId();
  const cardFieldId = useId();

  const initial = useMemo(
    () => ({
      amountText: centsToInput(purchase?.totalAmountCents ?? tx.amountCents),
      categoryId: purchase?.categoryId ?? tx.categoryId,
      date: purchase?.purchasedOn ?? tx.occurredOn,
      description: (purchase ? purchase.description : tx.description) ?? "",
      count: purchase?.installmentCount ?? 0,
    }),
    [purchase, tx],
  );
  const [amountText, setAmountText] = useState(initial.amountText);
  const [typedCents, setAmountCents] = useState(purchase?.totalAmountCents ?? tx.amountCents);
  // Intent 261209 (FR4.1, FR4.2): in a purchase, "Valor da parcela" shows the total divided by the
  // count (rounded down) until the person types a value of her own; then the total is that value
  // times the count. The total keeps being what is sent and compared.
  const [amountMode, setAmountMode] = useState<AmountMode>("total");
  const [installmentText, setInstallmentText] = useState("");
  const [installmentCents, setInstallmentCents] = useState<number | null>(null);
  const [category, setCategory] = useState(initial.categoryId);
  const [date, setDate] = useState(initial.date);
  const [description, setDescription] = useState(initial.description);
  const [count, setCount] = useState(initial.count);
  const [cardId, setCardId] = useState("");
  // Intent 261206, U3: "De quem é" in a shared organizer (BR1.1, BR1.2).
  const stored = data.ownership;
  const options = useMemo(() => editOptions(data), [data]);
  const ownershipShown = stored !== null && options.length > 0;
  const initialChoice: Choice = {
    ownership: stored?.ownership ?? "split",
    ownerMembershipId: stored?.ownerMembershipId ?? null,
  };
  const [choice, setChoice] = useState<Choice>(initialChoice);
  // Intent 261206, U7 (F5): "Pago com", only for the author and outside a purchase (BR2.1, BR2.4).
  const viewerId = data.people?.viewerMembershipId ?? null;
  const isAuthor = stored === null || stored.authorMembershipId === viewerId;
  const paidOptions = useMemo(() => paidWithOptions(data), [data]);
  const storedPaidWith = tx.paidWithBenefit;
  const initialPaidWith =
    storedPaidWith && storedPaidWith !== "other" ? storedPaidWith.benefitId : null;
  const [paidWith, setPaidWith] = useState<string | null>(initialPaidWith);
  const paidWithShown = purchase === null && isAuthor && paidOptions.length > 0;
  const paidWithDirty = paidWith !== initialPaidWith;
  const lockId = useId();
  const locked = paidWith !== null && organizer.kind === "shared";
  const shownChoice = locked ? MINE : choice;
  const [notice, setNotice] = useState<string | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [deciding, setDeciding] = useState<"author" | "split" | null>(null);
  const refuseRef = useRef<HTMLButtonElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [asking, setAsking] = useState<"save" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [scope, setScope] = useState<Scope>("only");
  const saveRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const perInstallment = purchase !== null && amountMode === "installment";
  const typedTotal =
    perInstallment && installmentCents !== null
      ? totalFromInstallment(installmentCents, count)
      : null;
  // The total of the form, in integer cents; NaN never: an invalid total is null.
  const total = typedTotal ? (typedTotal.ok ? typedTotal.value : null) : typedCents;
  const amountCents = total ?? 0;
  const shownInstallment = installmentShare(typedCents, count);

  const fieldsDirty =
    amountCents !== (purchase?.totalAmountCents ?? tx.amountCents) ||
    category !== initial.categoryId ||
    date !== initial.date ||
    description !== initial.description ||
    (purchase !== null && (count !== initial.count || cardId !== ""));
  // F5.3: a benefit turns "Dividida" or "Só de [nome]" into Só minha, sent with the save.
  const splitDirty = ownershipShown && optionKey(shownChoice) !== optionKey(initialChoice);
  const dirty = fieldsDirty || splitDirty || paidWithDirty;
  const splitChange = splitDirty ? { ownership: shownChoice } : {};
  const paidWithChange = paidWithDirty ? { paidWithBenefitId: paidWith } : {};
  const viewer = data.people?.viewerMembershipId ?? null;
  // BR3.4: the warning, before saving, when someone else changes a confirmed "Só de [nome]".
  const reconfirmName =
    stored && viewer
      ? needsReconfirm({
          stored,
          next: shownChoice,
          reopened:
            amountCents !== (purchase?.totalAmountCents ?? tx.amountCents) ||
            date !== initial.date ||
            (purchase !== null && count !== initial.count),
          writer: viewer,
        })
        ? stored.ownerName
        : null
      : null;
  const answering =
    stored?.ownership === "member" &&
    stored.confirmationStatus === "pending" &&
    stored.ownerMembershipId === viewer;
  const decidingRefused =
    stored?.ownership === "member" &&
    stored.confirmationStatus === "refused" &&
    stored.authorMembershipId === viewer;
  const amountValid = total !== null && amountCents > 0 && amountCents <= 999_999_999;
  // FR4.3: the message says which value is wrong.
  const amountHint = amountValid
    ? null
    : perInstallment && typedTotal && !typedTotal.ok && typedTotal.error.reason === "amount.max"
      ? "O total das parcelas passa do valor máximo de R$ 9.999.999,99"
      : amountCents > 999_999_999
        ? "O valor máximo é R$ 9.999.999,99"
        : "Digite um valor";

  function chooseAmountMode(mode: AmountMode) {
    if (mode === amountMode) return;
    if (mode === "total" && total !== null) {
      setAmountText(centsToInput(total));
      setAmountCents(total);
    }
    setInstallmentCents(null);
    setInstallmentText("");
    setAmountMode(mode);
  }
  const canSave = dirty && amountValid && date !== "" && !saving;

  function leave() {
    router.push("/inicio");
    router.refresh();
  }

  async function run<T>(work: () => Promise<ActionResult<T>>): Promise<boolean> {
    setSaving(true);
    setError(null);
    setCanRetry(false);
    try {
      const result = await work();
      if (result.ok) return true;
      // NFR7.14: the named person left while the screen was open.
      const gone =
        result.reason === "ownership.memberInvalid"
          ? memberGoneMessage(options.find((o) => o.key === optionKey(choice))?.name ?? null)
          : null;
      setError(gone ?? messageOf(result));
      setCanRetry(result.kind === "unexpected");
      return false;
    } catch {
      // Network failure: what was typed stays (NFR9.20).
      setError(SAVE_FAILED);
      setCanRetry(true);
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** U3: only "de quem é" changed, outside a recurring: transaction.ownership. */
  const onlyMark = splitDirty && !fieldsDirty && !paidWithDirty && editable.type !== "occurrence";

  /** BR9.2: an answer or a decision; the screen reads the expense again and says the result. */
  async function act(work: () => Promise<ActionResult<TransactionItem>>, done: string) {
    if (await run(work)) {
      setNotice(done);
      router.refresh();
    }
  }

  function answer(action: Answer | undefined, done: string) {
    if (!action || !stored) return;
    void act(
      () =>
        action({
          organizerId: organizer.organizerId,
          transactionId: tx.transactionId,
          revision: stored.confirmationRevision,
        }),
      done,
    );
  }

  function decide(decision: "author" | "split", chosen: Scope) {
    const action = props.decideRefusedAction;
    if (!action) return;
    void act(
      () =>
        action({
          organizerId: organizer.organizerId,
          transactionId: tx.transactionId,
          decision,
          ...(editable.type === "occurrence" ? { scope: chosen } : {}),
        }),
      LEDGER_TOASTS.saved,
    );
  }

  async function save(chosen?: Scope) {
    if (!canSave) return;
    const description_ = description.trim() || null;
    const ownershipAction = props.ownershipAction;
    const done =
      onlyMark && ownershipAction
        ? await run(() =>
            ownershipAction({
              organizerId: organizer.organizerId,
              transactionId: tx.transactionId,
              ownership: choice,
            }),
          )
        : purchase
          ? await run(() =>
              props.editPurchaseAction({
                organizerId: organizer.organizerId,
                purchaseId: purchase.purchaseId,
                totalAmountCents: amountCents,
                installmentCount: count,
                purchasedOn: date,
                categoryId: category,
                description: description_,
                ...(cardId ? { cardId } : {}),
                ...splitChange,
              }),
            )
          : await run(() =>
              props.editAction({
                organizerId: organizer.organizerId,
                transactionId: tx.transactionId,
                amountCents,
                categoryId: category,
                occurredOn: date,
                description: description_,
                ...(editable.type === "occurrence" ? { scope: chosen ?? "only" } : {}),
                ...splitChange,
                ...paidWithChange,
              }),
            );
    if (done) leave();
  }

  async function remove(): Promise<string | null> {
    const target = { organizerId: organizer.organizerId, transactionId: tx.transactionId };
    try {
      const result = purchase
        ? await props.deletePurchaseAction(target)
        : await props.deleteAction(editable.type === "occurrence" ? { ...target, scope } : target);
      if (!result.ok) return messageOf(result);
      leave();
      return null;
    } catch {
      return SAVE_FAILED;
    }
  }

  const registered = data.author
    ? `Registrado por ${data.author} em ${dayMonthOf(editable.createdAt)}`
    : `Registrado em ${dayMonthOf(editable.createdAt)}`;
  const deleteTexts = purchase
    ? {
        title: `Excluir compra (${purchase.installmentCount} parcelas)?`,
        impact: `As ${purchase.installmentCount} parcelas somem de todos os meses. Esta ação não pode ser desfeita.`,
        label: "Excluir compra",
      }
    : {
        title: "Excluir este lançamento?",
        impact: "Esta ação não pode ser desfeita.",
        label: "Excluir",
      };

  return (
    <>
      <header className="flex items-center justify-between pt-6">
        <button
          ref={backRef}
          type="button"
          data-testid="edit-back"
          onClick={() => (dirty ? setDiscarding(true) : leave())}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Voltar
        </button>
        <div className="flex items-center gap-3">
          <h1 className="type-section">Editar</h1>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-col gap-6 pt-6" data-testid="edit-screen">
        <p role="status" aria-live="polite" className="sr-only" data-testid="edit-notice">
          {notice ?? ""}
        </p>
        {answering && props.confirmAction && props.refuseAction ? (
          <section
            aria-label="Confirmação"
            className="flex flex-col gap-3 rounded-lg bg-card p-4"
            data-testid="confirm-panel"
          >
            <p className="text-[15px]">
              {stored?.authorName} lançou este gasto como só seu. Confirme para que ele desconte de
              você.
            </p>
            {/* NFR3.16: the revision the screen read goes back with the answer. */}
            <input
              type="hidden"
              name="revision"
              value={stored?.confirmationRevision ?? 0}
              data-testid="confirm-revision"
            />
            <div className="flex gap-2">
              <Button
                disabled={saving}
                data-testid="confirm-expense"
                onClick={() => answer(props.confirmAction, LEDGER_TOASTS.confirmed)}
              >
                Confirmar
              </Button>
              <Button
                ref={refuseRef}
                variant="outline"
                disabled={saving}
                data-testid="refuse-expense"
                onClick={() => setRefusing(true)}
              >
                Recusar
              </Button>
            </div>
          </section>
        ) : null}
        {decidingRefused && props.decideRefusedAction ? (
          <section
            aria-label="Gasto recusado"
            className="flex flex-col gap-3 rounded-lg bg-card p-4"
            data-testid="refused-panel"
          >
            <p className="text-[15px]">
              {stored?.ownerEnded
                ? "Recusado: ex-membro saiu do organizador. O que fazer com este gasto?"
                : `${stored?.ownerName ?? "ex-membro"} recusou este gasto. O que fazer com ele?`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={saving}
                data-testid="refused-keep-mine"
                onClick={() =>
                  editable.type === "occurrence" ? setDeciding("author") : decide("author", "only")
                }
              >
                Fica só minha
              </Button>
              <Button
                variant="outline"
                disabled={saving}
                data-testid="refused-split"
                onClick={() =>
                  editable.type === "occurrence" ? setDeciding("split") : decide("split", "only")
                }
              >
                Dividir
              </Button>
              <Button
                variant="destructive"
                disabled={saving}
                data-testid="refused-delete"
                onClick={() => setDeleting(true)}
              >
                Apagar
              </Button>
            </div>
          </section>
        ) : null}
        {purchase ? (
          <section
            aria-label="Compra parcelada"
            data-testid="purchase-summary"
            className="rounded-lg bg-card p-4 text-[15px]"
          >
            <p className="font-semibold">
              {purchase.description || data.categoryName} ·{" "}
              {tx.installment ? `${tx.installment.number}/${tx.installment.count}` : ""}
            </p>
            <p>
              {formatBRL(purchase.totalAmountCents)} em {purchase.installmentCount}x
              {data.cardName ? ` no ${data.cardName}` : ""}
            </p>
            <p className="text-muted-foreground">
              {purchase.installmentCount} parcelas de {formatBRL(purchase.installmentCents)}
              {purchase.lastInstallmentCents !== purchase.installmentCents
                ? ` (a última ${formatBRL(purchase.lastInstallmentCents)})`
                : ""}
            </p>
            <p className="text-muted-foreground">
              {shortMonth(purchase.firstMonth)} a {shortMonth(purchase.lastMonth)}
            </p>
            <p className="mt-2 text-sm font-medium">
              Alterar vale para as {purchase.installmentCount} parcelas
            </p>
          </section>
        ) : null}

        {/* Intent 261206, U1 (AC1.5.2): a gasto, with no way to turn it into an entrada. */}
        <p className="text-[13px] font-medium" data-testid="edit-kind">
          Gasto · {organizer.name}
        </p>

        <AmountField
          id="edit-amount"
          label={perInstallment ? "Valor da parcela em reais" : undefined}
          value={
            perInstallment
              ? installmentCents !== null
                ? installmentText
                : centsToInput(shownInstallment.cents)
              : amountText
          }
          onValueChange={(text, cents) => {
            if (perInstallment) {
              setInstallmentText(text);
              setInstallmentCents(cents);
            } else {
              setAmountText(text);
              setAmountCents(cents);
            }
          }}
          describedBy={amountHint ? "edit-amount-hint" : undefined}
          invalid={!amountValid}
        />
        {amountHint ? (
          <p
            id="edit-amount-hint"
            data-testid="edit-amount-hint"
            className="-mt-4 text-xs text-muted-foreground"
          >
            {amountHint}
          </p>
        ) : null}

        {purchase ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={countId} className="text-[13px] font-medium">
                Parcelas
              </label>
              <select
                id={countId}
                value={count}
                data-testid="edit-installment-count"
                onChange={(event) => setCount(Number(event.target.value))}
                className={SELECT}
              >
                {COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value}x
                  </option>
                ))}
              </select>
            </div>
            <AmountModeChoice
              value={amountMode}
              onChange={chooseAmountMode}
              testId="edit-amount-mode"
              disabled={saving}
            />
            {perInstallment ? (
              <div aria-live="polite" className="flex flex-col gap-1 text-[13px]">
                {total !== null ? (
                  <p
                    data-testid="edit-installment-total"
                    className="text-[15px] font-semibold tabular-nums"
                  >
                    Total: {formatBRL(total)}
                  </p>
                ) : null}
                {installmentCents === null && shownInstallment.rest > 0 ? (
                  <p data-testid="edit-installment-rest" className="text-muted-foreground">
                    Parcelas de {formatBRL(shownInstallment.cents)}; o resto,{" "}
                    {formatBRL(shownInstallment.rest)}, fica na última parcela.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={categoryId} className="text-[13px] font-medium">
            Categoria
          </label>
          <select
            id={categoryId}
            value={category}
            data-testid="edit-category"
            onChange={(event) => setCategory(event.target.value)}
            className={SELECT}
          >
            {data.categories.map((c) => (
              <option key={c.categoryId} value={c.categoryId}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={dateId} className="text-[13px] font-medium">
            {purchase ? "Data da compra" : "Data"}
          </label>
          <input
            id={dateId}
            type="date"
            value={date}
            max={maxDate(today)}
            required
            data-testid="edit-date"
            onChange={(event) => setDate(event.target.value)}
            className={SELECT}
          />
        </div>

        <DescriptionField value={description} onChange={setDescription} testId="edit-description" />

        {paidWithShown ? (
          <PaidWithField
            options={paidOptions}
            value={paidWith}
            onChange={setPaidWith}
            locksOwnership={organizer.kind === "shared"}
            lockId={lockId}
            disabled={saving}
            testId="edit-paid-with"
          />
        ) : paidWithMark(storedPaidWith) ? (
          // BR2.5: another member sees only that it was paid with a benefit.
          <p className="text-[13px] text-muted-foreground" data-testid="edit-paid-with-mark">
            Pago com {paidWithMark(storedPaidWith)}
          </p>
        ) : null}

        {ownershipShown ? (
          <OwnershipChoice
            options={options}
            value={shownChoice}
            onChange={setChoice}
            disabled={saving}
            reconfirmName={reconfirmName}
            confirmed={stored?.confirmationStatus === "confirmed" && !splitDirty}
            testId="edit-ownership"
            lockedBy={locked ? lockId : null}
          />
        ) : null}

        {purchase && data.cards.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={cardFieldId} className="text-[13px] font-medium">
              Cartão
            </label>
            <select
              id={cardFieldId}
              value={cardId}
              data-testid="edit-card"
              onChange={(event) => setCardId(event.target.value)}
              className={SELECT}
            >
              <option value="">Manter o cartão atual</option>
              {data.cards
                .filter((c) => c.cardId !== purchase.cardId)
                .map((c) => (
                  <option key={c.cardId} value={c.cardId}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
        ) : null}

        <p className="text-xs text-muted-foreground" data-testid="edit-registered">
          {registered}
        </p>

        {error ? (
          <div role="alert" className="flex flex-col gap-2">
            <p data-testid="edit-error" className="text-sm font-medium text-destructive">
              {error}
            </p>
            {canRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="edit-retry"
                onClick={() => void save(editable.type === "occurrence" ? scope : undefined)}
              >
                Tentar de novo
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 border-t border-border pt-6">
          <Button
            ref={saveRef}
            block
            disabled={!canSave}
            aria-disabled={!canSave}
            data-testid="edit-save"
            onClick={() => (editable.type === "occurrence" ? setAsking("save") : void save())}
          >
            {saving ? "Salvando…" : "Salvar"}
          </Button>
          <Button
            ref={deleteRef}
            variant="destructive"
            block
            data-testid="edit-delete"
            onClick={() => setDeleting(true)}
          >
            {purchase
              ? `Excluir compra (${purchase.installmentCount} parcelas)`
              : "Excluir lançamento"}
          </Button>
        </div>
      </main>

      <ConfirmDialog
        open={refusing}
        title="Recusar este gasto?"
        impact={REFUSE_CONFIRMATION}
        confirmLabel="Recusar"
        loadingLabel="Recusando…"
        onConfirm={async () => {
          setRefusing(false);
          answer(props.refuseAction, LEDGER_TOASTS.refused);
          return null;
        }}
        onClose={() => setRefusing(false)}
        returnFocus={() => refuseRef.current?.focus()}
        testId="refuse-dialog"
      />

      {deciding ? (
        <ScopeDialog
          title="Decidir este recorrente"
          scope={scope}
          onScope={setScope}
          onCancel={() => setDeciding(null)}
          onContinue={() => {
            const decision = deciding;
            setDeciding(null);
            decide(decision, scope);
          }}
          returnFocus={() => saveRef.current?.focus()}
        />
      ) : null}

      <Toast message={notice} onDismiss={() => setNotice(null)} />

      {asking ? (
        <ScopeDialog
          title="Alterar este recorrente"
          scope={scope}
          onScope={setScope}
          onCancel={() => setAsking(null)}
          onContinue={() => {
            setAsking(null);
            void save(scope);
          }}
          returnFocus={() => saveRef.current?.focus()}
        />
      ) : null}

      <ConfirmDialog
        open={deleting}
        title={deleteTexts.title}
        impact={deleteTexts.impact}
        confirmLabel={deleteTexts.label}
        loadingLabel="Excluindo…"
        onConfirm={remove}
        onClose={() => setDeleting(false)}
        returnFocus={() => deleteRef.current?.focus()}
        testId="delete-dialog"
      >
        {editable.type === "occurrence" ? (
          <ScopeChoice scope={scope} onScope={setScope} name="delete-scope" />
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={discarding}
        title="Descartar alterações?"
        impact="O que você mudou não será salvo."
        confirmLabel="Descartar"
        cancelLabel="Continuar editando"
        onConfirm={async () => {
          leave();
          return null;
        }}
        onClose={() => setDiscarding(false)}
        returnFocus={() => backRef.current?.focus()}
        testId="discard-dialog"
      />
    </>
  );
}

function ScopeChoice({
  scope,
  onScope,
  name,
}: {
  scope: Scope;
  onScope: (scope: Scope) => void;
  name: string;
}) {
  return (
    <fieldset className="mt-4 flex flex-col gap-2" data-testid={name}>
      <legend className="mb-1 text-[15px] font-medium">O que deve mudar?</legend>
      {(
        [
          ["only", "Só este mês"],
          ["forward", "Este e os próximos"],
        ] as const
      ).map(([value, label]) => (
        <label key={value} className="flex min-h-11 items-center gap-3 text-[15px]">
          <input
            type="radio"
            name={name}
            value={value}
            checked={scope === value}
            data-testid={`${name}-${value}`}
            onChange={() => onScope(value)}
            className="size-5"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function ScopeDialog({
  title,
  scope,
  onScope,
  onCancel,
  onContinue,
  returnFocus,
}: {
  title: string;
  scope: Scope;
  onScope: (scope: Scope) => void;
  onCancel: () => void;
  onContinue: () => void;
  returnFocus: () => void;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : onCancel())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          data-testid="scope-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus();
          }}
          className="sheet-fit fixed top-1/2 left-1/2 z-50 w-[calc(100%-48px)] max-w-[432px] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-card p-6 shadow-card"
        >
          <Dialog.Title className="text-lg leading-[26px] font-semibold">{title}</Dialog.Title>
          <ScopeChoice scope={scope} onScope={onScope} name="save-scope" />
          <div className="mt-6 flex flex-col gap-2">
            <Button block data-testid="scope-continue" onClick={onContinue}>
              Continuar
            </Button>
            <Dialog.Close asChild>
              <Button variant="ghost" block data-testid="scope-cancel">
                Cancelar
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
