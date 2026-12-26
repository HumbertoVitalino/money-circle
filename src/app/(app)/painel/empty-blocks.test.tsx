// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadCategoriesBlock,
  loadMonthExpensesFor,
} from "@/app/_server/personal-balance-use-cases";
import { CategoriesBlock, ExpensesBlock } from "./blocks";

// Intent 261214, U3 (FR3.3, FR7.1, FR9.1): the empty blocks of the panel keep their sentence and
// never bring the kitten, because they are blocks with amounts; and the cards of the panel settle
// when it opens, with the balance card first.
vi.mock("@/app/_server/personal-balance-use-cases", () => ({
  loadCategoriesBlock: vi.fn(),
  loadMonthExpensesFor: vi.fn(),
}));
vi.mock("@/app/_server/card-use-cases", () => ({}));
vi.mock("@/app/_server/benefits-use-cases", () => ({}));
vi.mock("@/app/_server/savings-use-cases", () => ({}));
vi.mock("@/app/_server/personal-income-use-cases", () => ({}));
vi.mock("../perfil/rendimentos/actions", () => ({}));
vi.mock("../organizer-actions", () => ({}));
vi.mock("./PanelClient", () => ({ PanelCategories: () => null, PanelOrganizers: () => null }));
vi.mock("./PanelIncomeEntries", () => ({ PanelIncomeEntries: () => null }));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const block = {
  session: {
    personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
    sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  },
  month: "2026-12",
  currentMonth: "2026-12",
  options: {},
};

afterEach(() => vi.resetAllMocks());

describe("the empty blocks of the panel (FR3.3)", () => {
  it("Gastos por categoria says the month has no expense, without the kitten", async () => {
    vi.mocked(loadCategoriesBlock).mockResolvedValue({ ok: true, value: [] } as never);
    render(await CategoriesBlock(block));
    expect(screen.getByTestId("empty-state")).toHaveTextContent("Nenhum gasto em dezembro");
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("Gastos do mês says the same, without the kitten", async () => {
    vi.mocked(loadMonthExpensesFor).mockResolvedValue({ ok: true, value: [] } as never);
    render(await ExpensesBlock({ ...block, today: "2026-12-15" }));
    expect(screen.getByTestId("empty-state")).toHaveTextContent("Nenhum gasto em dezembro");
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });
});

describe("the cards of the panel settle when it opens (FR9.1)", () => {
  it("puts the blocks in the settling group, with the balance card first (its LCP)", () => {
    const page = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "painel", "page.tsx"),
      "utf8",
    );
    const main = page.indexOf('<main key={month} className="motion-settle">');
    expect(main).toBeGreaterThan(-1);
    // The first child of the group is the balance block, the one that only rises.
    expect(page.indexOf("<BalanceBlock", main)).toBeLessThan(page.indexOf("<Suspense", main));
  });
});
