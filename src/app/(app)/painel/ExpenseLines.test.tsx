// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR7.1, FR7.2): the real value of an expense outside the
// person's part, muted, with its situation.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExpenseLineView } from "@/app/_server/personal-balance-use-cases";
import { ExpenseLines, shownValueOf } from "./ExpenseLines";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const CASA = "00000000-0000-4000-8000-0000000000ca";

function line(overrides: Partial<ExpenseLineView>): ExpenseLineView {
  return {
    transactionId: "00000000-0000-4000-8000-000000000001",
    organizerId: CASA,
    categoryId: "00000000-0000-4000-8000-0000000000c1",
    occurredOn: "2026-12-05",
    description: "Remédio do Rafa",
    amountCents: 15_000,
    myValueCents: 0,
    mark: "pending-other",
    ownerMembershipId: "m-rafa",
    authorMembershipId: "m-ana",
    organizerName: "Casa",
    categoryName: "Saúde",
    ownerLabel: "Rafa",
    editable: true,
    ...overrides,
  };
}

function renderOne(view: ExpenseLineView) {
  render(<ExpenseLines lines={[view]} today="2026-12-09" />);
  return screen.getByTestId("month-line");
}

describe("ExpenseLines in a block of the panel (intent 261214, FR6.2)", () => {
  it("leaves the card to the block; on its own screen each day is a card", () => {
    const { rerender } = render(<ExpenseLines lines={[line({})]} today="2026-12-09" inBlock />);
    expect(screen.getByTestId("month-lines").querySelector(".bg-card")).toBeNull();
    expect(screen.getByTestId("month-line")).toBeInTheDocument();
    rerender(<ExpenseLines lines={[line({})]} today="2026-12-09" />);
    expect(screen.getByTestId("month-lines").querySelector(".bg-card")).not.toBeNull();
  });
});

describe("ExpenseLines outside the person's part (FR7)", () => {
  it("shows R$ 150,00 muted, without a sign, waiting for Rafa's confirmation (FR7.1)", () => {
    const row = renderOne(line({}));
    expect(row).toHaveTextContent("R$ 150,00");
    expect(row).toHaveTextContent("aguardando confirmação de Rafa");
    expect(row).not.toHaveTextContent("R$ 0,00");
    expect(row).not.toHaveTextContent("−");
    expect(within(row).getByText("R$ 150,00")).toHaveClass("text-muted-foreground");
  });

  it("shows R$ 150,00 muted with the refusal mark (FR7.1)", () => {
    const row = renderOne(line({ mark: "refused-other" }));
    expect(row).toHaveTextContent("R$ 150,00");
    expect(row).toHaveTextContent("recusado por Rafa");
    expect(within(row).getByText("R$ 150,00")).toHaveClass("text-muted-foreground");
  });

  it("shows the value waiting for her own confirmation, and the one she refused", () => {
    expect(shownValueOf(line({ mark: "pending-mine" }))).toEqual({
      amountCents: 15_000,
      counts: false,
    });
    expect(shownValueOf(line({ mark: "refused-mine" }))).toEqual({
      amountCents: 15_000,
      counts: false,
    });
  });

  it("keeps her part on a split expense, counting (FR7.2)", () => {
    const row = renderOne(
      line({ mark: "split", amountCents: 100_000, myValueCents: 60_000, description: "Aluguel" }),
    );
    expect(row).toHaveTextContent("Dividida, minha parte");
    expect(row).toHaveTextContent("R$ 600,00");
    expect(row).not.toHaveTextContent("R$ 1.000,00");
  });

  it("keeps R$ 0,00 for an expense of someone else, which is not waiting", () => {
    expect(shownValueOf(line({ mark: "someone-else" }))).toEqual({
      amountCents: 0,
      counts: false,
    });
  });
});

describe("ExpenseLines paid with a benefit (intent 261206, U7: BR2.3, BR2.5)", () => {
  it("shows her VR expense with its value, the mark VR and no minus sign", () => {
    const row = renderOne(
      line({
        mark: "mine",
        myValueCents: 0,
        amountCents: 9_000,
        description: "Almoço",
        paidWith: { benefitId: "b-vr", kind: "vr" },
      }),
    );
    expect(row).toHaveTextContent("R$ 90,00");
    expect(row).toHaveTextContent("Só minha · VR");
    expect(row).not.toHaveTextContent("−");
  });

  it("shows only VR/VA for another member's expense", () => {
    const row = renderOne(
      line({ mark: "someone-else", myValueCents: 0, amountCents: 9_000, paidWith: "other" }),
    );
    expect(row).toHaveTextContent("VR/VA");
    expect(row).toHaveTextContent("R$ 90,00");
  });
});
