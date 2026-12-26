// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SplitConsent, type SplitConsentProps } from "./SplitConsent";
import { SplitPanel, type SplitPanelMember, type SplitPanelProps } from "./SplitPanel";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// R8 of intent 261206 U1 (F6–F8; BR2.3, BR2.5, BR3.1, BR3.2; AC1.2.1–AC1.2.5): the states of the
// month from the profile income, and the member's own consent and visibility.

const ana: SplitPanelMember = {
  membershipId: "m-ana",
  label: "Ana",
  isMe: false,
  ready: true,
  missingReason: null,
  incomeCents: null,
  proportionBasisPoints: 6_000,
  shareCents: 60_000,
};
const rafa: SplitPanelMember = {
  membershipId: "m-rafa",
  label: "Rafa Lima",
  isMe: true,
  ready: true,
  missingReason: null,
  incomeCents: 400_000,
  proportionBasisPoints: 4_000,
  shareCents: 40_000,
};

function setup(overrides: Partial<SplitPanelProps>) {
  render(
    <SplitPanel
      status="complete"
      splitTotalCents={100_000}
      members={[ana, rafa]}
      missingText={null}
      frozenText={null}
      {...overrides}
    />,
  );
}

describe("SplitPanel (R8)", () => {
  it("is a card with its title under the one of the screen, the shares in the colour of the text (intent 261214, FR6.1, FR6.2)", () => {
    setup({});
    expect(screen.getByRole("heading", { level: 2, name: "Divisão das despesas" })).toHaveClass(
      "type-section",
    );
    expect(screen.getByTestId("split-panel")).toHaveClass("rounded-card", "bg-card");
    for (const share of screen.getAllByTestId("split-member-share")) {
      expect(share.className).not.toMatch(/text-(accent|income|expense|destructive)/);
    }
  });

  it("computed: '60% R$ 600,00' per member, the hidden income as 'informada' (AC1.2.1, AC1.2.4)", () => {
    setup({});
    const rows = screen.getAllByTestId("split-member");
    expect(within(rows[0]!).getByTestId("split-member-income")).toHaveTextContent(
      "Renda: informada",
    );
    expect(within(rows[0]!).getByTestId("split-member-proportion")).toHaveTextContent("60,0%");
    expect(within(rows[0]!).getByTestId("split-member-share")).toHaveTextContent("R$ 600,00");
    expect(within(rows[1]!).getByTestId("split-member-name")).toHaveTextContent("Rafa Lima (você)");
    expect(within(rows[1]!).getByTestId("split-member-income")).toHaveTextContent(
      "Renda: R$ 4.000,00",
    );
    expect(screen.getByTestId("split-total")).toHaveTextContent("R$ 1.000,00");
    expect(screen.queryByTestId("split-keep-recording")).not.toBeInTheDocument();
  });

  it("waiting: who is missing what, in text, that expenses go on, and no share (AC1.2.2, AC1.2.3)", () => {
    setup({
      status: "missing",
      members: [
        {
          ...ana,
          ready: false,
          missingReason: "no-income",
          proportionBasisPoints: null,
          shareCents: null,
        },
        {
          ...rafa,
          ready: false,
          missingReason: "no-consent",
          proportionBasisPoints: null,
          shareCents: null,
        },
      ],
      missingText: "Falta a renda de Ana em dezembro e o consentimento de Rafa Lima.",
      keepRecordingText: "Os gastos continuam sendo registrados.",
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Falta a renda de Ana em dezembro e o consentimento de Rafa Lima.",
    );
    expect(screen.getByTestId("split-keep-recording")).toHaveTextContent(
      "Os gastos continuam sendo registrados.",
    );
    const incomes = screen.getAllByTestId("split-member-income");
    expect(incomes[0]).toHaveTextContent("falta a renda");
    expect(incomes[1]).toHaveTextContent("falta o consentimento");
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

  it("frozen: the stored shares with why, the ex-member without a name and no income (BR2.6)", () => {
    setup({
      status: "frozen",
      members: [{ ...ana, label: "ex-membro" }, rafa],
      frozenText: "Divisão guardada quando um membro saiu",
      keepRecordingText: "Os gastos continuam sendo registrados.",
    });
    expect(screen.getByRole("note")).toHaveTextContent("Divisão guardada quando um membro saiu");
    expect(screen.getAllByTestId("split-member-name")[0]).toHaveTextContent("ex-membro");
    expect(screen.queryByTestId("split-member-income")).not.toBeInTheDocument();
    expect(screen.queryByTestId("split-keep-recording")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("split-member-share")).toHaveLength(2);
    expect(screen.getByTestId("split-panel")).toHaveAttribute("data-status", "frozen");
  });
});

function consent(overrides: Partial<SplitConsentProps> = {}) {
  const props: SplitConsentProps = {
    organizerName: "Casa",
    hasConsent: false,
    visibility: "proportion",
    deductionWarning: false,
    noIncomeText: null,
    onAccept: vi.fn(async () => null),
    onChooseVisibility: vi.fn(async () => null),
    ...overrides,
  };
  render(<SplitConsent {...props} />);
  return props;
}

describe("SplitConsent (F6, F8; BR3.1, BR3.2)", () => {
  it("asks for the consent with the exact new text and accepts it (AC1.2.5)", async () => {
    const props = consent();
    expect(screen.getByTestId("split-consent-text")).toHaveTextContent(
      "Para dividir os gastos da Casa pela renda, a Divisão usa a renda que você informa no seu perfil. Você escolhe se os outros membros veem o valor ou só a proporção.",
    );
    expect(screen.queryByTestId("split-visibility-amount")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("split-consent-accept"));
    expect(props.onAccept).toHaveBeenCalledTimes(1);
  });

  it("keeps a refusal in text and lets the person try again", async () => {
    const onAccept = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce("Não foi possível concluir o pedido.")
      .mockResolvedValueOnce(null);
    consent({ onAccept });
    await userEvent.click(screen.getByTestId("split-consent-accept"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível concluir o pedido.",
    );
    await userEvent.click(screen.getByTestId("split-consent-accept"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(onAccept).toHaveBeenCalledTimes(2);
  });

  it("without a source in the month, says so with the way to Perfil > Rendimentos (F6)", () => {
    consent({ noIncomeText: "Você ainda não tem renda no perfil para dezembro" });
    expect(screen.getByTestId("split-no-income")).toHaveTextContent(
      "Você ainda não tem renda no perfil para dezembro.",
    );
    expect(screen.getByTestId("split-income-link")).toHaveAttribute("href", "/perfil/rendimentos");
  });

  it("with the consent, offers the visibility as radio buttons with the 2-member warning (F8)", async () => {
    const props = consent({ hasConsent: true, deductionWarning: true });
    expect(screen.queryByTestId("split-consent-accept")).not.toBeInTheDocument();
    expect(screen.getByTestId("split-visibility-proportion")).toBeChecked();
    const group = screen.getByRole("group", { name: "Quem vê o valor da sua renda" });
    expect(group).toHaveAccessibleDescription(
      "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção.",
    );
    await userEvent.click(screen.getByTestId("split-visibility-amount"));
    expect(props.onChooseVisibility).toHaveBeenCalledWith("amount");
  });

  it("shows no 2-member warning with 3 or more members", () => {
    consent({ hasConsent: true, deductionWarning: false });
    expect(screen.queryByTestId("split-deduction-warning")).not.toBeInTheDocument();
  });
});
