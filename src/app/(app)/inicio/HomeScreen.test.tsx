// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeData, TransactionItem } from "@/app/_server/use-cases";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { ActionResult } from "../app-handlers";
import { HomeScreen } from "./HomeScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const refresh = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push }) }));

const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

function item(id: number, occurredOn: string, amountCents = 5000): TransactionItem {
  return {
    transactionId: `t-${id}`,
    amountCents,
    occurredOn,
    categoryName: "Mercado",
  };
}

/** Intent 261206, U3: a row of Ana named for the viewer Rafa. */
function ownershipOf(
  ownership: "split" | "member",
  status: "pending" | null,
): NonNullable<TransactionItem["ownership"]> {
  return {
    ownership,
    authorMembershipId: "m-ana",
    ownerMembershipId: ownership === "member" ? "m-rafa" : null,
    confirmationStatus: status,
    confirmationRevision: 0,
    ownerEnded: false,
    authorName: "Ana",
    ownerName: ownership === "member" ? "Rafa" : null,
    viewerMembershipId: "m-rafa",
  };
}

function data(items: TransactionItem[], nextCursor: string | null = null): HomeData {
  return {
    person: { personId: "p", displayName: "Ana", verifiedEmail: "ana@exemplo.com" },
    organizer: { organizerId: ORGANIZER, name: "Pessoal", kind: "personal", activeMemberCount: 1 },
    month: "2026-11",
    categories: [
      {
        categoryId: "00000000-0000-4000-8000-000000000001",
        name: "Alimentação",
        kind: "expense",
        archived: false,
      },
    ],
    page: { items, nextCursor },
  };
}

// The screen loads the quick record on demand. Compiling that module for the first time can take
// longer than a findBy waits when the whole suite runs, so it is loaded before the tests.
beforeAll(async () => {
  await import("@/ui-kit/QuickAdd/QuickAdd");
});

describe("HomeScreen (T3/T5, F5)", () => {
  it("shows the organizer, the Lançamentos tab, the month and the empty state (AC1.5.1)", () => {
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Pessoal");
    expect(screen.getByTestId("tab-transactions")).toHaveTextContent("Lançamentos");
    expect(screen.getByTestId("month-title")).toHaveTextContent("Novembro 2026");
    const empty = expectEmptyList("Que tal registrar o primeiro gasto?");
    expect(within(empty).getByTestId("empty-record")).toHaveTextContent("Registrar gasto");
    expect(screen.getByTestId("profile-link")).toHaveAttribute("href", "/perfil");
  });

  it("intent 261214: has one h1, Lançamentos, with and without the switcher (FR6.1)", () => {
    const props = { today: "2026-11-28", recordAction: vi.fn(), loadMoreAction: vi.fn() };
    const { unmount } = render(<HomeScreen data={data([])} {...props} />);
    expectScreenTitle("Lançamentos");
    unmount();
    render(<HomeScreen data={data([])} {...props} switcher={<button>Casa</button>} />);
    expectScreenTitle("Lançamentos");
    expect(screen.getByRole("button", { name: "Casa" })).toBeInTheDocument();
    expect(screen.queryByTestId("organizer-name")).not.toBeInTheDocument();
  });

  it("intent 261214: has one apricot action, Registrar gasto when empty and (+) with a list (FR6.2)", () => {
    const props = { today: "2026-11-28", recordAction: vi.fn(), loadMoreAction: vi.fn() };
    const { unmount } = render(<HomeScreen data={data([])} {...props} />);
    expectOnlyAccent("empty-record");
    expect(screen.getByTestId("fab-add")).toBeInTheDocument();
    unmount();
    render(<HomeScreen data={data([item(1, "2026-11-28")])} {...props} />);
    expectOnlyAccent("fab-add");
    expect(screen.queryByTestId("empty-state")).not.toBeInTheDocument();
  });

  it("intent 261214: Registrar gasto opens the same quick record as (+) and takes the focus back (FR7.1)", async () => {
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("empty-record"));
    expect(await screen.findByTestId("quick-add")).toBeInTheDocument();
    expect(screen.getByTestId("amount-input")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("empty-record")).toHaveFocus());
  });

  it("intent 261214: the first expense recorded from the empty list leaves the focus on (+)", async () => {
    const recordAction = vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: { ...item(7, "2026-11-28"), categoryName: "Alimentação" },
    }));
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={recordAction}
        loadMoreAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("empty-record"));
    await userEvent.type(await screen.findByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("transaction-row")).toBeInTheDocument();
    expect(screen.queryByTestId("empty-record")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("fab-add")).toHaveFocus());
  });

  it("U5: shows the BalanceCard of the month and navigates months through the address (F1, F3)", async () => {
    render(
      <HomeScreen
        data={{
          ...data([]),
          month: "2026-10",
          currentMonth: "2026-11",
          balance: {
            organizerId: ORGANIZER,
            month: "2026-10",
            expenseCents: 376_544,
            balanceCents: -376_544,
          },
        }}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.getByRole("region", { name: "Resumo de outubro" })).toBeInTheDocument();
    // Intent 261206, U4 (BR7.2): "Saídas do mês", without a sign.
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("R$ 3.765,44");
    expect(screen.getByTestId("panel-link")).toHaveAttribute("href", "/painel");
    expect(screen.getByTestId("tab-summary")).toHaveAttribute("href", "/resumo?mes=2026-10");
    await userEvent.click(screen.getByTestId("month-next"));
    expect(push).toHaveBeenLastCalledWith("/inicio");
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(push).toHaveBeenLastCalledWith("/inicio?mes=2026-09");
  });

  it("intent 261209: goes to a future month up to lastMonth, and records there by default (FR3.1, FR3.5, FR3.7)", async () => {
    const recordAction = vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: { ...item(8, "2027-02-28"), categoryName: "Alimentação" },
    }));
    const future = {
      ...data([]),
      month: "2027-02",
      currentMonth: "2026-11",
      lastMonth: "2027-03",
    };
    render(
      <HomeScreen
        data={future}
        today="2026-11-30"
        recordAction={recordAction}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.getByTestId("month-future")).toHaveTextContent("Futuro");
    await userEvent.click(screen.getByTestId("month-next"));
    expect(push).toHaveBeenLastCalledWith("/inicio?mes=2027-03");

    // The 30th does not exist in February: the last day of the month.
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.type(await screen.findByTestId("amount-input"), "8000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    // Intent 261215 (FR3.1): the date shows on the Quando line, apart from the organizer.
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("dom., 28 de fev. de 2027");
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Pessoal");
    await userEvent.click(screen.getByTestId("record-button"));
    expect(recordAction).toHaveBeenCalledWith(
      expect.objectContaining({ occurredOn: "2027-02-28", amountCents: 8_000 }),
    );
    // The row is of the month shown, so it joins the list.
    await screen.findByTestId("toast");
    expect(screen.getAllByTestId("transaction-row")).toHaveLength(1);
  });

  it("intent 261209: stops '>' at lastMonth (FR3.1)", () => {
    render(
      <HomeScreen
        data={{ ...data([]), month: "2027-03", currentMonth: "2026-11", lastMonth: "2027-03" }}
        today="2026-11-30"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  });

  it("groups the month by day, most recent first (BR4.8)", () => {
    render(
      <HomeScreen
        data={data([item(1, "2026-11-28"), item(2, "2026-11-27"), item(3, "2026-11-01")])}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.getAllByTestId("day-label").map((label) => label.textContent)).toEqual([
      "Hoje",
      "Ontem",
      "01/11",
    ]);
  });

  it("loads 50 more at the end of the list", async () => {
    const loadMoreAction = vi.fn(
      async (): Promise<ActionResult<{ items: TransactionItem[]; nextCursor: string | null }>> => ({
        ok: true,
        value: { items: [item(9, "2026-11-02")], nextCursor: null },
      }),
    );
    render(
      <HomeScreen
        data={data([item(1, "2026-11-28")], "cursor-1")}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={loadMoreAction}
      />,
    );
    await userEvent.click(screen.getByTestId("load-more"));
    await waitFor(() => expect(screen.getAllByTestId("transaction-row")).toHaveLength(2));
    expect(loadMoreAction).toHaveBeenCalledWith({
      organizerId: ORGANIZER,
      month: "2026-11",
      cursor: "cursor-1",
    });
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });

  it("shows the error in place of the rest of the list and retries (BR4.9, AC3.4.3)", async () => {
    const loadMoreAction = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        ok: true,
        value: { items: [item(9, "2026-11-02")], nextCursor: null },
      });
    render(
      <HomeScreen
        data={data([item(1, "2026-11-28")], "cursor-1")}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={loadMoreAction}
      />,
    );
    await userEvent.click(screen.getByTestId("load-more"));
    expect(await screen.findByTestId("error-state")).toHaveTextContent(
      "Não foi possível carregar.",
    );
    await userEvent.click(screen.getByTestId("retry-button"));
    await waitFor(() => expect(screen.getAllByTestId("transaction-row")).toHaveLength(2));
  });

  it("opens the quick record with (+), records and shows the new row at the top with the toast (AC2.1.1)", async () => {
    const recordAction = vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: { ...item(7, "2026-11-28"), categoryName: "Alimentação" },
    }));
    render(
      <HomeScreen
        data={data([item(1, "2026-11-27")])}
        today="2026-11-28"
        recordAction={recordAction}
        loadMoreAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    const amount = await screen.findByTestId("amount-input");
    await userEvent.type(amount, "5000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));

    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto registrado.");
    const rows = screen.getAllByTestId("transaction-row");
    expect(within(rows[0]!).getByText("Alimentação")).toBeInTheDocument();
    expect(screen.getAllByTestId("day-label")[0]).toHaveTextContent("Hoje");
    expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument();
    // The categories are read again, now with this use (BR7.1).
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("takes the new order for the next opening and keeps the list (BR7.1, F6)", async () => {
    const actions = { today: "2026-11-28", recordAction: vi.fn(), loadMoreAction: vi.fn() };
    const first = data([item(1, "2026-11-28")]);
    const pet = { ...first.categories[0]!, categoryId: "pet", name: "Pet" };
    const { rerender } = render(<HomeScreen data={first} {...actions} />);
    // What router.refresh() brings: the same page with the categories in the new order.
    rerender(
      <HomeScreen data={{ ...first, categories: [pet, ...first.categories] }} {...actions} />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    await screen.findByTestId("amount-input");
    expect(
      within(screen.getByRole("group", { name: "Categoria" }))
        .getAllByRole("button", { pressed: false })
        .map((chip) => chip.textContent),
    ).toEqual(["Pet", "Alimentação"]);
    expect(screen.getAllByTestId("transaction-row", {})).toHaveLength(1);
  });

  it("offers Desfazer in the toast and removes the row when undone (U4, BR14.4)", async () => {
    const recordAction = vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: { ...item(7, "2026-11-28"), categoryName: "Alimentação" },
    }));
    const undoAction = vi.fn(async () => ({ ok: true as const, value: { undone: true } }));
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={recordAction}
        loadMoreAction={vi.fn()}
        undoAction={undoAction}
      />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.type(await screen.findByTestId("amount-input"), "500");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto registrado.");
    expect(screen.getAllByTestId("transaction-row")).toHaveLength(1);
    await userEvent.click(screen.getByTestId("toast-undo"));
    await waitFor(() =>
      expect(undoAction).toHaveBeenCalledWith({ organizerId: ORGANIZER, transactionId: "t-7" }),
    );
    expect(await screen.findByText("Registro desfeito.")).toBeInTheDocument();
    expect(screen.queryByTestId("transaction-row")).not.toBeInTheDocument();
    // Each row opens the edit screen (T6).
  });

  it("links each row to its edit screen and shows the marks (U4, T5, T6)", () => {
    render(
      <HomeScreen
        data={data([
          { ...item(1, "2026-11-28"), recurring: true },
          { ...item(2, "2026-11-28"), installment: { number: 3, count: 10 } },
        ])}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    const rows = screen.getAllByTestId("transaction-row");
    expect(rows[0]).toHaveAttribute("href", "/lancamentos/t-1");
    expect(rows[0]).toHaveTextContent("recorrente");
    expect(rows[1]).toHaveTextContent("3/10");
  });

  it("U6: shows the Divisão tab and the ownership mark inside a shared organizer, with no pending-income band (intent 261206 U1, U3 BR7.3)", () => {
    const shared: HomeData = {
      ...data([
        { ...item(1, "2026-11-28"), ownership: ownershipOf("member", "pending") },
        { ...item(2, "2026-11-28"), ownership: ownershipOf("split", null) },
      ]),
      organizer: { organizerId: ORGANIZER, name: "Casa", kind: "shared", activeMemberCount: 2 },
    };
    render(
      <HomeScreen
        data={shared}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    // The income per membership is gone, and the band about it with it (F11).
    expect(screen.queryByTestId("pending-income")).not.toBeInTheDocument();
    expect(screen.getByTestId("tab-split")).toHaveAttribute("href", "/divisao");
    const rows = screen.getAllByTestId("transaction-row");
    expect(rows[0]).toHaveTextContent("aguardando sua confirmação");
    // Dividida has no mark (BR7.3).
    expect(rows[1]).not.toHaveTextContent("dividida");
  });

  it("U6: shows no Divisão tab in Pessoal", () => {
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={vi.fn()}
        loadMoreAction={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("tab-split")).not.toBeInTheDocument();
  });

  it("shows the server message inside the quick record when recording fails", async () => {
    const recordAction = vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: false,
      kind: "not_found",
      reason: "organizer.not_found",
      message: "Não encontrado.",
    }));
    render(
      <HomeScreen
        data={data([])}
        today="2026-11-28"
        recordAction={recordAction}
        loadMoreAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.type(await screen.findByTestId("amount-input"), "500");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent("Não encontrado.");
  });
});

// Work 261209-usability-quick-wins (FR1.1 to FR1.3).
describe("HomeScreen toast of a purchase on a card (FR1)", () => {
  const NUBANK = "00000000-0000-4000-8000-0000000000cc";
  const withCard: HomeData = {
    ...data([]),
    month: "2026-12",
    cards: [
      {
        cardId: NUBANK,
        name: "Nubank",
        closingDay: 5,
        role: "owner",
        share: null,
        archived: false,
        currentInvoice: { invoiceMonth: "2026-12", totalCents: 0, status: "open" },
      },
    ],
  };
  const recordAction = () =>
    vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: { ...item(7, "2026-12-09", 20_000), categoryName: "Alimentação" },
    }));

  beforeEach(() => window.localStorage.clear());

  it("names the invoice of the installments and links to it next to Desfazer (FR1.1, FR1.2)", async () => {
    render(
      <HomeScreen
        data={withCard}
        today="2026-12-09"
        recordAction={recordAction()}
        loadMoreAction={vi.fn()}
        undoAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.selectOptions(await screen.findByTestId("record-card"), NUBANK);
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "3");
    await userEvent.type(screen.getByTestId("amount-input"), "60000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));

    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "3 parcelas a partir da fatura de jan/2027.",
    );
    expect(screen.getByTestId("toast-invoice")).toHaveAttribute(
      "href",
      `/cartoes/${NUBANK}/fatura?mes=2027-01`,
    );
    expect(screen.getByTestId("toast-invoice")).toHaveTextContent("Ver fatura");
    expect(screen.getByTestId("toast-undo")).toHaveTextContent("Desfazer");
  });

  it("keeps Gasto registrado. without Ver fatura for an expense without a card (FR1.3)", async () => {
    render(
      <HomeScreen
        data={withCard}
        today="2026-12-09"
        recordAction={recordAction()}
        loadMoreAction={vi.fn()}
        undoAction={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    expect(await screen.findByTestId("record-card")).toHaveValue("");
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto registrado.");
    expect(screen.queryByTestId("toast-invoice")).not.toBeInTheDocument();
    expect(screen.getByTestId("toast-undo")).toBeInTheDocument();
  });
});
