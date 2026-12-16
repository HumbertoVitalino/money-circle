// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SummaryData } from "@/app/_server/overview-use-cases";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import type { ActionResult } from "../app-handlers";
import { type MonthOverviewAction, SummaryScreen, summaryHref } from "./SummaryScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// F2, F3, BR19.3–BR19.6, NFR9.22: the summary's four states and the month navigation.
const ORGANIZER = {
  organizerId: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
  name: "Casa",
  kind: "shared" as const,
  activeMemberCount: 2,
};

function summary(
  month: string,
  overrides: Partial<SummaryData["overview"]> = {},
  lastMonth = "2026-12",
): SummaryData {
  return {
    organizer: ORGANIZER,
    organizers: [ORGANIZER],
    month,
    currentMonth: "2026-11",
    lastMonth,
    overview: {
      summary: {
        organizerId: ORGANIZER.organizerId,
        month,
        expenseCents: 376_544,
        balanceCents: -376_544,
      },
      categories: [
        { categoryId: "c-1", name: "Moradia", totalCents: 200_000, percent: 53 },
        { categoryId: "c-2", name: "Outras", totalCents: 176_544, percent: 47 },
      ],
      months: [
        { month: "2026-10", expenseCents: 1_000 },
        { month, expenseCents: 376_544 },
      ],
      ...overrides,
    },
  };
}

function setup(loadMonth: MonthOverviewAction, initial = summary("2026-11")) {
  render(<SummaryScreen initial={initial} loadMonth={loadMonth} />);
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("SummaryScreen (T7)", () => {
  it("intent 261214: has one h1, Resumo, with and without the switcher, and no apricot action (FR6.1, FR6.2)", () => {
    const initial = summary("2026-11");
    const { unmount } = render(<SummaryScreen initial={initial} loadMonth={vi.fn()} />);
    expectScreenTitle("Resumo");
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Casa");
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
    unmount();
    render(
      <SummaryScreen initial={initial} loadMonth={vi.fn()} switcher={<button>Casa</button>} />,
    );
    expectScreenTitle("Resumo");
    expect(screen.queryByTestId("organizer-name")).not.toBeInTheDocument();
  });

  it("shows the BalanceCard, the bars and the 6 months, with the Resumo tab current (AC3.1.1, AC3.2.1)", () => {
    setup(vi.fn());
    expect(screen.getByTestId("tab-summary")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("tab-transactions")).toHaveAttribute("href", "/inicio");
    // Intent 261206 (U4, BR7.3): the top shows the month's expenses, never a balance.
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("R$ 3.765,44");
    expect(screen.queryByTestId("balance-amount")).not.toBeInTheDocument();
    expect(screen.getByTestId("panel-link")).toHaveAttribute("href", "/painel");
    expect(screen.getAllByTestId("category-bar")[0]).toHaveTextContent("Moradia, R$ 2.000,00, 53%");
    expect(screen.getByText("Por mês, últimos 6")).toBeInTheDocument();
    // Intent 261209 (FR3.1): ">" goes on from the current month up to lastMonth.
    expect(screen.getByTestId("month-next")).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByTestId("month-future")).not.toBeInTheDocument();
  });

  it("goes to the next month, marks it 'Futuro' and stops at lastMonth (intent 261209, FR3.1, FR3.7)", async () => {
    const loadMonth = vi
      .fn<MonthOverviewAction>()
      .mockResolvedValueOnce({ ok: true, value: summary("2026-12", { categories: [] }) });
    setup(loadMonth);
    await userEvent.click(screen.getByTestId("month-next"));
    expect(loadMonth).toHaveBeenCalledWith({ month: "2026-12" });
    expect(window.location.search).toBe("?mes=2026-12");
    expect(await screen.findByTestId("month-future")).toHaveTextContent("Futuro");
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByTestId("month-next")).toHaveAccessibleName("Próximo mês, indisponível");
  });

  it("keeps '>' disabled in the current month when lastMonth is the current month", () => {
    setup(vi.fn(), summary("2026-11", {}, "2026-11"));
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  });

  it("U4: shows the top of the organizer with Minha parte and what stayed out (F9, BR7.1, BR7.4)", () => {
    setup(vi.fn(), {
      ...summary("2026-11"),
      top: {
        expenseCents: 344_000,
        outsideTotalCents: 30_000,
        myShare: { myShareCents: 172_000, partial: false },
      },
    });
    expect(screen.getByTestId("balance-expense")).toHaveTextContent("R$ 3.440,00");
    expect(screen.getByTestId("balance-my-share")).toHaveTextContent("R$ 1.720,00");
    expect(screen.getByTestId("balance-outside")).toHaveTextContent(
      "R$ 300,00 aguardando confirmação ou recusados, fora do total",
    );
  });

  it("loads the previous month in place, keeps it in the address and in the tabs (BR19.6)", async () => {
    let answer: (value: ActionResult<SummaryData>) => void = () => {};
    const loadMonth = vi.fn(
      () => new Promise<ActionResult<SummaryData>>((resolve) => (answer = resolve)),
    );
    setup(loadMonth);
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(screen.getByTestId("loading-state")).toBeInTheDocument();
    expect(window.location.search).toBe("?mes=2026-10");
    expect(loadMonth).toHaveBeenCalledWith({ month: "2026-10" });
    answer({ ok: true, value: summary("2026-10", { categories: [] }) });
    await screen.findByTestId("empty-state");
    expectEmptyList("Os gastos do mês aparecem aqui, separados por categoria.");
    expect(screen.getByTestId("month-title")).toHaveTextContent("Outubro 2026");
    expect(screen.getByTestId("tab-transactions")).toHaveAttribute("href", "/inicio?mes=2026-10");
  });

  it("shows the failure with Tentar de novo, which reads the month again (NFR9.22)", async () => {
    const loadMonth = vi
      .fn<MonthOverviewAction>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true, value: summary("2026-10") });
    setup(loadMonth);
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(await screen.findByTestId("error-state")).toHaveTextContent(
      "Não foi possível carregar.",
    );
    await userEvent.click(screen.getByTestId("retry-button"));
    await waitFor(() => expect(screen.getByTestId("balance-card")).toBeInTheDocument());
    expect(loadMonth).toHaveBeenNthCalledWith(2, { month: "2026-10" });
  });

  it("shows not found when the person is no longer a member, and an error for other failures", async () => {
    const loadMonth = vi
      .fn<MonthOverviewAction>()
      .mockResolvedValueOnce({ ok: false, kind: "not_found", message: "Não encontrado." })
      .mockResolvedValueOnce({ ok: false, kind: "unexpected", message: "x" });
    setup(loadMonth);
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(await screen.findByTestId("empty-state")).toHaveTextContent("Não encontrado.");
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(await screen.findByTestId("error-state")).toBeInTheDocument();
  });

  it("goes back to the plain address in the current month and hides an empty 6-month chart", () => {
    expect(summaryHref("2026-11", "2026-11")).toBe("/resumo");
    expect(summaryHref("2026-09", "2026-11")).toBe("/resumo?mes=2026-09");
    setup(vi.fn(), summary("2026-11", { months: [] }));
    expect(screen.queryByTestId("monthly-bars")).not.toBeInTheDocument();
  });
});
