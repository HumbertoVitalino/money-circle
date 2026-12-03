// MonthlyOverview application: "Exportar meus dados (CSV)" (F5, US6.1). Read only through the
// ports, never IncomeSplit, so no income can reach the file (BR19.9, NFR7.11):
// 1. the organizers come only from listMyOrganizers, never from the request (BR19.8, NFR3.24);
// 2. the current month of each one is ensured (BR15.8), before the range is read;
// 3. the first and last month come from getTransactionMonthRange, future dates included (Q3);
// 4. the transactions are read in windows of 60 months (NFR10.12); each window becomes text and
//    is dropped before the next, with the category names and author labels it needs;
// 5. the whole text is built before it is returned: a failure in any window is an error and no
//    partial file (NFR9.24).
import type { CategoriesPortV1 } from "@/categories/contracts/categories-port.v1";
import type { LedgerPortV1, TransactionViewV1 } from "@/ledger/contracts/ledger-port.v1";
import { csvLines, csvStart, type ExportRow, exportFileName } from "@/monthly-overview/domain/csv";
import { orderForExport } from "@/monthly-overview/domain/export-order";
import { exportWindows } from "@/monthly-overview/domain/month-window";
import type {
  OrganizerSummaryV1,
  OrganizersPortV1,
} from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { civilDateInSaoPaulo, monthOf } from "@/shared-kernel/month-ref";
import { ok } from "@/shared-kernel/result";

/** BR12.1 of U3: the label of an author whose membership ended. */
const FORMER_MEMBER = "ex-membro";

export interface ExportDeps {
  organizers: Pick<OrganizersPortV1, "listMyOrganizers" | "getMembershipLabels">;
  ledger: Pick<
    LedgerPortV1,
    "ensureMonth" | "getTransactionMonthRange" | "listTransactionsForExport"
  >;
  categories: Pick<CategoriesPortV1, "getCategoryNames">;
  now?: () => Date;
}

export interface ExportFile {
  /** "orcabeto-lancamentos-AAAA-MM-DD.csv" with the day of São Paulo. */
  fileName: string;
  /** The whole CSV, with its byte order mark. */
  content: string;
  /** How many transactions the file has (logged only as a number, NFR13.12). */
  rowCount: number;
}

export async function exportTransactions(deps: ExportDeps): Promise<Result<ExportFile>> {
  const now = (deps.now ?? (() => new Date()))();
  const fileName = exportFileName(civilDateInSaoPaulo(now));
  const mine = await deps.organizers.listMyOrganizers();
  if (!mine.ok) return mine;
  const organizers = new Map(mine.value.map((o) => [o.organizerId, o]));
  const ids = [...organizers.keys()];
  const empty = ok({ fileName, content: csvStart(), rowCount: 0 });
  if (ids.length === 0) return empty;

  const current = monthOf(now);
  for (const organizerId of ids) {
    const ensured = await deps.ledger.ensureMonth(organizerId, current);
    if (!ensured.ok) return ensured;
  }
  const range = await deps.ledger.getTransactionMonthRange(ids);
  if (!range.ok) return range;
  if (!range.value) return empty;

  const labels = createLabelBook(deps);
  let content = csvStart();
  let rowCount = 0;
  for (const window of exportWindows(range.value.first, range.value.last)) {
    const views = await deps.ledger.listTransactionsForExport(ids, window.from, window.to);
    if (!views.ok) return views;
    const rows = await toExportRows(views.value, organizers, labels);
    if (!rows.ok) return rows;
    content += csvLines(orderForExport(rows.value));
    rowCount += rows.value.length;
  }
  return ok({ fileName, content, rowCount });
}

type Row = ExportRow & { organizerId: string };

async function toExportRows(
  views: readonly TransactionViewV1[],
  organizers: ReadonlyMap<string, OrganizerSummaryV1>,
  labels: LabelBook,
): Promise<Result<Row[]>> {
  const learned = await labels.learn(views);
  if (!learned.ok) return learned;
  return ok(
    views.map((v) => ({
      organizerId: v.organizerId,
      occurredOn: v.occurredOn,
      organizerName: organizers.get(v.organizerId)?.name ?? "",
      kind: v.kind,
      categoryName: labels.categoryName(v.organizerId, v.categoryId),
      amountCents: v.amountCents,
      description: v.description,
      authorLabel: labels.authorLabel(v.organizerId, v.authorMembershipId),
    })),
  );
}

interface LabelBook {
  /** Reads the category names and author labels of `views` not read in an earlier window. */
  learn(views: readonly TransactionViewV1[]): Promise<Result<void>>;
  categoryName(organizerId: string, categoryId: string): string;
  authorLabel(organizerId: string, membershipId: string): string;
}

/** Names per organizer, kept across windows so each one is read once. */
function createLabelBook(deps: Pick<ExportDeps, "organizers" | "categories">): LabelBook {
  const categories = new Map<string, Map<string, string>>();
  const authors = new Map<string, Map<string, string>>();
  const bookOf = (books: Map<string, Map<string, string>>, organizerId: string) => {
    const found = books.get(organizerId) ?? new Map<string, string>();
    books.set(organizerId, found);
    return found;
  };

  async function learnOrganizer(organizerId: string, views: readonly TransactionViewV1[]) {
    const categoryBook = bookOf(categories, organizerId);
    const authorBook = bookOf(authors, organizerId);
    const newCategories = unknown(
      views.map((v) => v.categoryId),
      categoryBook,
    );
    const newAuthors = unknown(
      views.map((v) => v.authorMembershipId),
      authorBook,
    );
    if (newCategories.length > 0) {
      const names = await deps.categories.getCategoryNames(organizerId, newCategories);
      if (!names.ok) return names;
      for (const c of names.value) categoryBook.set(c.categoryId, c.name);
    }
    if (newAuthors.length > 0) {
      const found = await deps.organizers.getMembershipLabels(organizerId, newAuthors);
      if (!found.ok) return found;
      for (const l of found.value) authorBook.set(l.membershipId, l.label);
    }
    return ok(undefined);
  }

  return {
    async learn(views) {
      for (const organizerId of new Set(views.map((v) => v.organizerId))) {
        const learned = await learnOrganizer(
          organizerId,
          views.filter((v) => v.organizerId === organizerId),
        );
        if (!learned.ok) return learned;
      }
      return ok(undefined);
    },
    categoryName: (organizerId, categoryId) => categories.get(organizerId)?.get(categoryId) ?? "",
    authorLabel: (organizerId, membershipId) =>
      authors.get(organizerId)?.get(membershipId) ?? FORMER_MEMBER,
  };
}

function unknown(ids: readonly string[], book: ReadonlyMap<string, string>): string[] {
  return [...new Set(ids)].filter((id) => !book.has(id));
}
