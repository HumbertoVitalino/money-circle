// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { transactionMarks } from "@/ui-kit/extension-registry";
import { dayLabel, groupByDay, monthTitle } from "./group-by-day";
import { expenseMarkText, paidWithMark, TransactionRow } from "./TransactionRow";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("TransactionRow with the icons of the brand (intent 261214, FR3.4)", () => {
  it.each([
    ["Moradia", "housing"],
    ["Plantas", "other"],
  ])("shows the icon of %s in the sand square, hidden from screen readers", (category, icon) => {
    render(<TransactionRow categoryName={category} amountCents={1_000} dateLabel="01/11" />);
    const svg = screen.getByTestId("transaction-row").querySelector("svg")!;
    expect(svg).toHaveAttribute("data-icon", icon);
    expect(svg.parentElement).toHaveClass("rounded-field", "bg-secondary");
    expect(svg.parentElement).toHaveAttribute("aria-hidden", "true");
  });
});

describe("TransactionRow of U4 (T5, BR14.8)", () => {
  it("shows the marks recorrente and n/N in the metadata and reads them", () => {
    render(
      <TransactionRow
        categoryName="Moradia"
        amountCents={210_000}
        dateLabel="01/11"
        marks={["recorrente"]}
      />,
    );
    expect(screen.getByText("01/11 · recorrente")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Moradia, menos 2100 reais, 01/11, recorrente",
    );
  });

  it("intent 261206 U3: shows the ownership mark from the registry next to the others, in text (BR7.3, NFR8.25)", () => {
    render(
      <TransactionRow
        categoryName="Mercado"
        amountCents={32_000}
        dateLabel="01/11"
        marks={transactionMarks({
          recurring: false,
          installment: { number: 3, count: 10 },
          ownership: {
            ownership: "member",
            authorMembershipId: "m-ana",
            ownerMembershipId: "m-rafa",
            confirmationStatus: "refused",
            confirmationRevision: 1,
            ownerEnded: false,
            authorName: "Ana",
            ownerName: "Rafa",
            viewerMembershipId: "m-ana",
          },
        })}
      />,
    );
    expect(screen.getByText("01/11 · 3/10 · recusado por Rafa")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Mercado, menos 320 reais, 01/11, 3/10, recusado por Rafa",
    );
  });

  it("shows the description as the main text and the category in the metadata", () => {
    render(
      <TransactionRow
        categoryName="Casa"
        description="Geladeira"
        amountCents={15_000}
        dateLabel="Hoje"
        author="Rafa"
        marks={["1/10"]}
      />,
    );
    expect(screen.getByText("Geladeira")).toBeInTheDocument();
    expect(screen.getByText("Hoje · Casa · Rafa · 1/10")).toBeInTheDocument();
  });

  it("is a link to the edit screen when it has an address (T6)", () => {
    render(
      <TransactionRow
        categoryName="Mercado"
        amountCents={5000}
        dateLabel="Hoje"
        href="/lancamentos/abc"
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/lancamentos/abc");
    // The name holds the visible text (WCAG 2.5.3) and the amount in words.
    expect(link.textContent).toContain("Mercado");
    expect(link.textContent).toMatch(/−\sR\$\s50,00/);
    expect(link.textContent).toContain("menos 50 reais");
    expect(link).not.toHaveAttribute("aria-label");
    expect(link).toHaveAttribute("data-testid", "transaction-row");
  });
});

describe("TransactionRow (BR4.11; intent 261206 U1: expenses only)", () => {
  it("shows the category, the date and the expense with the minus sign U+2212", () => {
    render(<TransactionRow categoryName="Alimentação" amountCents={5000} dateLabel="Hoje" />);
    expect(screen.getByText("Alimentação")).toBeInTheDocument();
    expect(screen.getByText("Hoje")).toBeInTheDocument();
    expect(screen.getByTestId("transaction-amount").textContent).toMatch(/^− R\$\s50,00$/);
    expect(screen.getByTestId("transaction-amount")).toHaveClass("text-expense");
  });

  it("reads the amount with words, never relying on the colour", () => {
    render(<TransactionRow categoryName="Mercado" amountCents={31240} dateLabel="Ontem" />);
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Mercado, menos 312 reais e 40 centavos, Ontem",
    );
  });

  it("shows the author only when given, and never a plus sign", () => {
    render(
      <TransactionRow
        categoryName="Moradia"
        amountCents={100}
        dateLabel="01/11"
        author="Ana"
        marks={["recorrente"]}
      />,
    );
    expect(screen.getByTestId("transaction-amount").textContent).toMatch(/^− R\$\s1,00$/);
    expect(screen.getByText("01/11 · Ana · recorrente")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Moradia, menos 1 real, 01/11, Ana, recorrente",
    );
  });

  it("does not show an author in the personal space", () => {
    render(<TransactionRow categoryName="Lazer" amountCents={1} dateLabel="Hoje" />);
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Lazer, menos 0 reais e 1 centavo, Hoje",
    );
  });
});

describe("TransactionRow of intent 261206, U4 (BR5.4, R1, R6)", () => {
  it("shows the organizer, the category and the mark in text with her part", () => {
    render(
      <TransactionRow
        categoryName="Mercado"
        description="Mercado da semana"
        organizerName="Casa"
        amountCents={38_400}
        dateLabel="12/12"
        marks={[expenseMarkText("split", null)!]}
      />,
    );
    expect(screen.getByText("12/12 · Casa · Mercado · Dividida, minha parte")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Mercado da semana, Casa, Mercado, menos 384 reais, 12/12, Dividida, minha parte",
    );
    expect(screen.getByTestId("transaction-amount")).toHaveTextContent("− R$ 384,00");
  });

  it("an expense that does not count shows R$ 0,00 without the minus sign", () => {
    render(
      <TransactionRow
        categoryName="Roupa"
        organizerName="Casa"
        amountCents={0}
        counts={false}
        dateLabel="08/12"
        marks={[expenseMarkText("refused-other", "Ana")!]}
      />,
    );
    const amount = screen.getByTestId("transaction-amount");
    expect(amount).toHaveTextContent(/^R\$\s0,00$/);
    expect(amount).toHaveClass("text-muted-foreground");
    expect(screen.getByRole("group")).toHaveAccessibleName(
      "Roupa, Casa, 0 reais, 08/12, recusado por Ana",
    );
  });

  it("writes every mark of BR5.4 in words", () => {
    expect(expenseMarkText("personal", null)).toBeNull();
    expect(expenseMarkText("mine", null)).toBe("Só minha");
    expect(expenseMarkText("someone-else", "Rafa")).toBe("Só de Rafa");
    expect(expenseMarkText("someone-else", null)).toBe("Só de outra pessoa");
    expect(expenseMarkText("pending-mine", null)).toBe("aguardando sua confirmação");
    expect(expenseMarkText("pending-other", "Rafa")).toBe("aguardando confirmação de Rafa");
    expect(expenseMarkText("refused-mine", null)).toBe("recusado por você");
    expect(expenseMarkText("split-waiting", null)).toBe("Dividida, a Divisão ainda espera");
    expect(expenseMarkText("left-organizer", null)).toBe(
      "você saiu deste organizador: minha parte",
    );
  });
});

describe("TransactionRow of intent 261206, U7 (BR2.5)", () => {
  it.each([
    [{ benefitId: "b-vr", kind: "vr" as const }, "VR"],
    [{ benefitId: "b-va", kind: "va" as const }, "VA"],
    ["other" as const, "VR/VA"],
  ])("marks an expense paid with %o as %s, in text and without the minus sign", (paid, text) => {
    render(
      <TransactionRow
        categoryName="Almoço"
        organizerName="Pessoal"
        amountCents={6000}
        dateLabel="Hoje"
        paidWith={paidWithMark(paid)}
      />,
    );
    const amount = screen.getByTestId("transaction-amount");
    expect(amount).toHaveTextContent(/^R\$\s60,00$/);
    expect(amount).toHaveClass("text-muted-foreground");
    expect(screen.getByRole("group")).toHaveAccessibleName(
      `Almoço, Pessoal, 60 reais, Hoje, ${text}`,
    );
  });

  it("has no mark and keeps the minus sign when it was not paid with a benefit", () => {
    expect(paidWithMark(null)).toBeNull();
    expect(paidWithMark(undefined)).toBeNull();
    render(
      <TransactionRow categoryName="Almoço" amountCents={6000} dateLabel="Hoje" paidWith={null} />,
    );
    expect(screen.getByTestId("transaction-amount")).toHaveTextContent("− R$ 60,00");
  });
});

describe("month list groups (BR4.8)", () => {
  const items = [
    { id: "a", occurredOn: "2026-11-28" },
    { id: "b", occurredOn: "2026-11-28" },
    { id: "c", occurredOn: "2026-11-27" },
    { id: "d", occurredOn: "2026-11-01" },
  ];

  it("groups by day as Hoje, Ontem and dd/mm, in the list order", () => {
    const groups = groupByDay(items, "2026-11-28");
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ["Hoje", ["a", "b"]],
      ["Ontem", ["c"]],
      ["01/11", ["d"]],
    ]);
  });

  it("names yesterday across the month", () => {
    expect(dayLabel("2026-11-30", "2026-12-01")).toBe("Ontem");
    expect(dayLabel("2026-11-29", "2026-12-01")).toBe("29/11");
  });

  it("titles the month in Portuguese", () => {
    expect(monthTitle("2026-11")).toBe("Novembro 2026");
    expect(monthTitle("2027-03")).toBe("Março 2027");
  });
});
