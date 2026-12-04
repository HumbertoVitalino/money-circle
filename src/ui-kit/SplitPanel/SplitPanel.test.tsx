// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PendingIncomeBanner } from "@/ui-kit/PendingIncomeBanner/PendingIncomeBanner";
import { SplitPanel, type SplitPanelMember, type SplitPanelProps } from "./SplitPanel";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// F2, BR20.8–BR20.10, BR20.12, NFR8.6: the four states of the month and the pending band.

const ana: SplitPanelMember = {
  membershipId: "m-ana",
  label: "Ana",
  isMe: false,
  reported: true,
  amountCents: null,
  proportionBasisPoints: 6_000,
  shareCents: 192_000,
};
const rafa: SplitPanelMember = {
  membershipId: "m-rafa",
  label: "Rafa Lima",
  isMe: true,
  reported: true,
  amountCents: 400_000,
  proportionBasisPoints: 4_000,
  shareCents: 128_000,
};

function setup(overrides: Partial<SplitPanelProps>) {
  render(
    <SplitPanel
      status="complete"
      splitTotalCents={320_000}
      members={[ana, rafa]}
      missingText={null}
      frozenText={null}
      {...overrides}
    />,
  );
}

describe("SplitPanel (T8)", () => {
  it("complete: one row per member with income, proportion and share; the hidden one as 'informada' (AC5.4.1, AC5.1.2)", () => {
    setup({});
    const rows = screen.getAllByTestId("split-member");
    expect(within(rows[0]!).getByTestId("split-member-income")).toHaveTextContent(
      "Renda: informada",
    );
    expect(within(rows[0]!).getByTestId("split-member-proportion")).toHaveTextContent("60,0%");
    expect(within(rows[0]!).getByTestId("split-member-share")).toHaveTextContent("R$ 1.920,00");
    expect(within(rows[1]!).getByTestId("split-member-name")).toHaveTextContent("Rafa Lima (você)");
    expect(within(rows[1]!).getByTestId("split-member-income")).toHaveTextContent("R$ 4.000,00");
    expect(screen.getByTestId("split-total")).toHaveTextContent("R$ 3.200,00");
  });

  it("missing: says who is missing in text and shows no share nor proportion (AC5.5.1)", () => {
    setup({
      status: "missing",
      members: [
        { ...ana, reported: false, proportionBasisPoints: null, shareCents: null },
        { ...rafa, proportionBasisPoints: null, shareCents: null },
      ],
      missingText: "Falta a renda de dezembro de Ana",
    });
    expect(screen.getByRole("status")).toHaveTextContent("Falta a renda de dezembro de Ana");
    expect(screen.getAllByTestId("split-member-income")[0]).toHaveTextContent("Renda: falta");
    expect(screen.queryByTestId("split-member-share")).not.toBeInTheDocument();
    expect(screen.queryByTestId("split-member-proportion")).not.toBeInTheDocument();
  });

  it("no split: proportions and 'Nenhuma despesa dividida neste mês.' without shares", () => {
    setup({
      status: "no-split",
      splitTotalCents: 0,
      members: [
        { ...ana, shareCents: null },
        { ...rafa, shareCents: null },
      ],
    });
    expect(screen.getByTestId("split-no-split")).toHaveTextContent(
      "Nenhuma despesa dividida neste mês.",
    );
    expect(screen.getAllByTestId("split-member-proportion")).toHaveLength(2);
    expect(screen.queryByTestId("split-member-share")).not.toBeInTheDocument();
  });

  it("frozen: the stored shares with why, the ex-member without a name and no income (BR20.9)", () => {
    setup({
      status: "frozen",
      members: [{ ...ana, label: "ex-membro" }, rafa],
      frozenText: "Divisão guardada quando um membro saiu",
    });
    expect(screen.getByRole("note")).toHaveTextContent("Divisão guardada quando um membro saiu");
    expect(screen.getAllByTestId("split-member-name")[0]).toHaveTextContent("ex-membro");
    expect(screen.queryByTestId("split-member-income")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("split-member-share")).toHaveLength(2);
    expect(screen.getByTestId("split-panel")).toHaveAttribute("data-status", "frozen");
  });
});

describe("PendingIncomeBanner (F4, AC5.2.2)", () => {
  it("announces who is missing, with a link to the Divisão, and shows nothing without text", () => {
    const { rerender } = render(
      <PendingIncomeBanner text="Ana ainda não informou a renda de dezembro" href="/divisao" />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ana ainda não informou a renda de dezembro",
    );
    expect(screen.getByTestId("pending-income-link")).toHaveAttribute("href", "/divisao");
    rerender(<PendingIncomeBanner text={null} />);
    expect(screen.queryByTestId("pending-income")).not.toBeInTheDocument();
  });
});
