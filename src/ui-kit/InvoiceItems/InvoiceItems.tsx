// The purchases of R12 (intent 261206, U5: F10; BR4.1 to BR4.6): the ones the reader sees in
// detail, grouped by organizer (the Pessoais first, then the shared ones by name), each with its
// date, its description, the installment, "de quem é" and the confirmation; then one line with
// the sum of the others, never their detail (BR4.2, BR4.3). Every amount in BRL, from integer
// cents; the total of the summary is the sum of the lines (NFR3.34).
import type { InvoiceItemV1, InvoiceV1 } from "@/cards/contracts/cards-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";

/** Under "Nada por aqui ainda.", with the kitten asleep (intent 261214, U4, FR7.1, FR7.2). */
export const EMPTY_INVOICE = "As compras desta fatura aparecem aqui.";

/** U3: "de quem é" and the confirmation, as text; null in a Pessoal. */
export function ownershipText(item: InvoiceItemV1): string | null {
  if (item.organizerKind === "personal" || item.ownership === null) return null;
  if (item.ownership === "split") return "Dividida";
  if (item.ownership === "author") return "Só de quem lançou";
  const who = `Só de ${item.ownerDisplayName ?? "outra pessoa"}`;
  if (item.confirmationStatus === "pending") return `${who} · aguardando confirmação`;
  if (item.confirmationStatus === "refused") return `${who} · recusada`;
  return who;
}

/** "15/11" of "2026-11-15". */
function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** The summed line: the guest's Pessoal for the owner, or the purchases out of sight. */
export function summedLabel(invoice: Pick<InvoiceV1, "role" | "activeShareLabel">): string {
  return invoice.role === "owner" && invoice.activeShareLabel
    ? `Pessoal de ${invoice.activeShareLabel} (somado)`
    : "Outras compras do cartão (somado)";
}

export function InvoiceItems({ invoice }: { invoice: InvoiceV1 }) {
  const groups = new Map<string, { name: string; items: InvoiceItemV1[] }>();
  for (const item of invoice.visibleItems) {
    const group = groups.get(item.organizerId) ?? { name: item.organizerName, items: [] };
    group.items.push(item);
    groups.set(item.organizerId, group);
  }
  if (groups.size === 0 && invoice.notVisibleSumCents === 0) {
    return (
      <div data-testid="invoice-empty">
        <EmptyState title={EMPTY_TITLE}>{EMPTY_INVOICE}</EmptyState>
      </div>
    );
  }
  return (
    <section
      aria-label="Compras da fatura"
      className="flex flex-col gap-4"
      data-testid="invoice-items"
    >
      {[...groups.entries()].map(([organizerId, group]) => (
        <div key={organizerId} className="flex flex-col gap-2">
          <h3 className="type-label text-muted-foreground">{group.name}</h3>
          <ul className="rounded-card bg-card px-4">
            {group.items.map((item) => {
              const ownership = ownershipText(item);
              return (
                <li
                  key={item.transactionId}
                  className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0"
                  data-testid="invoice-item"
                >
                  <span className="w-12 type-caption text-muted-foreground tabular-nums">
                    {dayMonth(item.occurredOn)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base break-words">
                      {item.description ?? "Compra"}
                      {item.installment
                        ? ` · parcela ${item.installment.number} de ${item.installment.count}`
                        : ""}
                    </span>
                    {ownership ? (
                      <span className="block type-caption text-muted-foreground">{ownership}</span>
                    ) : null}
                  </span>
                  <span className="text-base font-bold whitespace-nowrap tabular-nums">
                    {formatBRL(item.amountCents)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {invoice.notVisibleSumCents > 0 ? (
        <div
          className="flex min-h-12 items-center gap-3 rounded-card bg-card px-4 py-2"
          data-testid="invoice-summed"
        >
          <span className="min-w-0 flex-1 text-base">{summedLabel(invoice)}</span>
          <span className="text-base font-bold whitespace-nowrap tabular-nums">
            {formatBRL(invoice.notVisibleSumCents)}
          </span>
        </div>
      ) : null}
    </section>
  );
}
