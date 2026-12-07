"use client";

// The edit screen (T6, F3): any active member changes and deletes a transaction (FR6.4). A single
// one (BR14.5, BR14.6); an occurrence, asking "Só este mês" or "Este e os próximos" before saving
// and before deleting (BR15.3, BR15.4, BR15.7); an installment opens the whole purchase, whose
// changes and deletion apply to every installment (BR17.6, BR17.7). "Salvar" stays disabled
// while nothing changed; leaving with changes asks "Descartar alterações?". A failure keeps what
// was typed and offers "Tentar de novo" (NFR9.20); the dialogs give the focus back (NFR8.4).
// U6: "Dividida / Individual" on an expense of a shared organizer with 2 or more members; a mark
// changed alone is saved by its own action (BR20.7).
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useId, useMemo, useRef, useState } from "react";
import type { EditScreenData } from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import type { DeletedWhat } from "@/ledger/application/delete-transaction";
import type { PurchaseSummary } from "@/ledger/application/edit-transaction";
import { shortMonth } from "@/ledger/domain/installment-rules";
import { formatBRL } from "@/shared-kernel/format-brl";
import { normalizeAmountInput } from "@/shared-kernel/amount-input";
import { addMonths, dateInMonth, dayOfDate, monthOfDate } from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { DescriptionField } from "@/ui-kit/QuickAdd/sections";
import { hasSplit } from "@/ui-kit/registrations/u6";
import { type SplitMode, SplitModeField } from "@/ui-kit/SplitMode/SplitModeSection";
import type { ActionResult } from "../../app-handlers";
import { SAVE_FAILED } from "../../messages";

type Scope = "only" | "forward";
type Deleted = ActionResult<{ deleted: DeletedWhat; count: number }>;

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
    splitMode?: SplitMode;
  }) => Promise<ActionResult<TransactionItem>>;
  /** U6 (BR20.7): the mark changed alone (transaction.split_mode). */
  splitModeAction?: (input: {
    organizerId: string;
    transactionId: string;
    splitMode: SplitMode;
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
    splitMode?: SplitMode;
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
  const [amountCents, setAmountCents] = useState(purchase?.totalAmountCents ?? tx.amountCents);
  const [category, setCategory] = useState(initial.categoryId);
  const [date, setDate] = useState(initial.date);
  const [description, setDescription] = useState(initial.description);
  const [count, setCount] = useState(initial.count);
  const [cardId, setCardId] = useState("");
  // U6 (BR20.7): "Dividida / Individual", only where the split exists (every line is an expense
  // since intent 261206, U1).
  const splitShown =
    tx.splitMode !== null &&
    hasSplit({ organizerKind: organizer.kind, activeMemberCount: organizer.activeMemberCount });
  const initialSplit: SplitMode = tx.splitMode ?? "split";
  const [splitMode, setSplitMode] = useState<SplitMode>(initialSplit);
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

  const fieldsDirty =
    amountCents !== (purchase?.totalAmountCents ?? tx.amountCents) ||
    category !== initial.categoryId ||
    date !== initial.date ||
    description !== initial.description ||
    (purchase !== null && (count !== initial.count || cardId !== ""));
  const splitDirty = splitShown && splitMode !== initialSplit;
  const dirty = fieldsDirty || splitDirty;
  const splitChange = splitDirty ? { splitMode } : {};
  const amountValid = amountCents > 0 && amountCents <= 999_999_999;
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
      setError(messageOf(result));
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

  /** U6: only the mark changed, outside a recurring: transaction.split_mode. */
  const onlyMark = splitDirty && !fieldsDirty && editable.type !== "occurrence";

  async function save(chosen?: Scope) {
    if (!canSave) return;
    const description_ = description.trim() || null;
    const splitModeAction = props.splitModeAction;
    const done =
      onlyMark && splitModeAction
        ? await run(() =>
            splitModeAction({
              organizerId: organizer.organizerId,
              transactionId: tx.transactionId,
              splitMode,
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
        <h1 className="text-lg font-semibold">Editar</h1>
      </header>

      <main className="flex flex-col gap-6 pt-6" data-testid="edit-screen">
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
          value={amountText}
          onValueChange={(text, cents) => {
            setAmountText(text);
            setAmountCents(cents);
          }}
          invalid={!amountValid}
        />

        {purchase ? (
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

        {splitShown ? (
          <SplitModeField value={splitMode} onChange={setSplitMode} testId="edit-split-mode" />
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
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          data-testid="scope-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus();
          }}
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-48px)] max-w-[432px] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-card p-6 shadow-card"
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
