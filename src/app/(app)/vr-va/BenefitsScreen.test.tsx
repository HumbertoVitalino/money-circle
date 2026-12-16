// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BenefitUsageData, BenefitsScreenData } from "@/app/_server/benefits-use-cases";
import type { BenefitRechargeV1, BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import { comesBefore, expectOnlyAccent, expectOnSheet } from "@/testing/sheet-expectations";
import { BENEFITS_EMPTY, BenefitsScreen, type BenefitsScreenProps } from "./BenefitsScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

// Intent 261206, U7 (R14; F1 to F3, F6, F7; BR1.1 to BR1.7): the flows of the screen, the negative
// balance in text, the refusals that keep what was typed and each block with its own warning.
const KEY = "5e6f7081-92a3-4cad-9e2f-3a4b5c6d7e8f";
const VR: BenefitV1 = {
  benefitId: "b-vr",
  kind: "vr",
  name: "VR",
  archived: false,
  balanceCents: -5_000,
};
const VA: BenefitV1 = {
  benefitId: "b-va",
  kind: "va",
  name: "VA",
  archived: true,
  balanceCents: 0,
};
const RECHARGE: BenefitRechargeV1 = {
  rechargeId: "r1",
  amountCents: 80_000,
  rechargedOn: "2026-12-05",
};
const USAGE: BenefitUsageData = {
  benefitId: "b-vr",
  month: "2026-12",
  lines: [
    { key: "o1:c1", organizerName: "Casa", categoryName: "Mercado", totalCents: 60_000, count: 2 },
    {
      key: "o2:c2",
      organizerName: "Pessoal",
      categoryName: "Almoço",
      totalCents: 25_000,
      count: 3,
    },
  ],
  totalCents: 85_000,
  count: 5,
};

const ok = <T,>(value: T) => ({ ok: true as const, value });

function data(over: Partial<BenefitsScreenData> = {}): BenefitsScreenData {
  return {
    benefits: ok([VR, VA]),
    usage: ok(USAGE),
    month: "2026-12",
    today: "2026-12-11",
    ...over,
  };
}

function setup(
  over: Partial<BenefitsScreenData> = {},
  actionsOver: Partial<BenefitsScreenProps> = {},
) {
  const props: BenefitsScreenProps = {
    data: data(over),
    createAction: vi.fn(async (input: { kind: "vr" | "va"; name: string }) =>
      ok({ ...VR, benefitId: "b9", kind: input.kind, name: input.name, balanceCents: 0 }),
    ),
    renameAction: vi.fn(async () => ok(undefined)),
    archiveAction: vi.fn(async () => ok(undefined)),
    restoreAction: vi.fn(async () => ok(undefined)),
    rechargeAction: vi.fn(async () => ok({ rechargeId: "r9" })),
    deleteRechargeAction: vi.fn(async () => ok(undefined)),
    loadRechargesAction: vi.fn(async () => ok({ items: [RECHARGE], nextCursor: null })),
    loadUsageAction: vi.fn(async () => ok({ ...USAGE, lines: [], totalCents: 0, count: 0 })),
    newKey: () => KEY,
    ...actionsOver,
  };
  render(<BenefitsScreen {...props} />);
  return props;
}

beforeEach(() => refresh.mockReset());

describe("BenefitsScreen (intent 261206, U7: R14)", () => {
  it("shows each active benefit with its balance, the negative one in text (BR1.2, BR1.4)", () => {
    setup();
    expect(screen.getByTestId("benefit-balance-vr")).toHaveTextContent("−R$ 50,00 (negativo)");
    expect(screen.queryByTestId("benefit-va")).not.toBeInTheDocument();
    // The archived VA leaves its kind free (BR1.1, BR1.6).
    expect(screen.getByTestId("benefits-new")).toBeInTheDocument();
  });

  it("shows the invitation without a benefit and creates the free kind with its name (F1, BR1.8)", async () => {
    const props = setup({ benefits: ok([]), usage: ok({ ...USAGE, benefitId: null }) });
    expect(screen.getByTestId("benefits-empty")).toHaveTextContent(
      "Que tal cadastrar seu VR ou VA para acompanhar o saldo?",
    );
    // Intent 261214, U4 (FR7.1, FR7.2): the kitten asleep and the same action, inside the list.
    const empty = expectEmptyList(BENEFITS_EMPTY);
    expect(within(empty).getByTestId("benefits-new")).toHaveTextContent("Cadastrar benefício");
    expect(screen.queryByTestId("benefits-usage")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("benefits-new"));
    await userEvent.click(screen.getByTestId("benefit-kind-va"));
    expect(screen.getByTestId("benefit-name")).toHaveValue("VA");
    await userEvent.click(screen.getByTestId("benefit-save"));
    expect(props.createAction).toHaveBeenCalledWith({ kind: "va", name: "VA" });
    expect(await screen.findByTestId("toast")).toHaveTextContent("Benefício cadastrado.");
    expect(refresh).toHaveBeenCalled();
  });

  it("hides Cadastrar benefício when both kinds are active (BR1.1)", () => {
    setup({ benefits: ok([VR, { ...VA, archived: false }]) });
    expect(screen.queryByTestId("benefits-new")).not.toBeInTheDocument();
  });

  // Intent 261214, U4 (FR6.1, FR6.2, FR3.3).
  it("has its title, the way back to the panel, one apricot action and no kitten beside the amounts", () => {
    setup();
    expectScreenTitle("VR/VA");
    const back = screen.getByTestId("back-link");
    expect(back).toHaveTextContent("Voltar ao painel");
    expect(back).toHaveAttribute("href", "/painel");
    expectOnlyAccent("benefits-new");
    expect(screen.queryByTestId("brand-mascot")).not.toBeInTheDocument();
  });

  it("marks the benefit of the month's use with aria-pressed and the sand, with two benefits (FR6.2)", () => {
    setup({ benefits: ok([VR, { ...VA, archived: false }]) });
    const vr = screen.getByTestId("benefits-usage-vr");
    const va = screen.getByTestId("benefits-usage-va");
    expect(vr).toHaveAttribute("aria-pressed", "true");
    expect(vr).toHaveClass("bg-muted");
    expect(va).toHaveAttribute("aria-pressed", "false");
    expect(va).not.toHaveClass("bg-muted");
  });

  it("records a recharge with the typed amount, today and the key of the opening (F2)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("benefit-recharge-vr"));
    await userEvent.type(screen.getByTestId("amount-input"), "800,00");
    await userEvent.click(screen.getByTestId("benefit-recharge-save"));
    // The server turns the text into integer cents (parseAmountInput).
    expect(props.rechargeAction).toHaveBeenCalledWith({
      benefitId: "b-vr",
      amount: "800,00",
      rechargedOn: "2026-12-11",
      idempotencyKey: KEY,
    });
    expect(await screen.findByTestId("toast")).toHaveTextContent("Recarga registrada.");
  });

  it("keeps what was typed when the recharge is refused (BR1.3)", async () => {
    setup(
      {},
      {
        rechargeAction: vi.fn(async () => ({
          ok: false as const,
          kind: "conflict" as const,
          message: "Este benefício está arquivado.",
        })),
      },
    );
    await userEvent.click(screen.getByTestId("benefit-recharge-vr"));
    await userEvent.type(screen.getByTestId("amount-input"), "100000");
    await userEvent.click(screen.getByTestId("benefit-recharge-save"));
    expect(await screen.findByTestId("benefit-recharge-error")).toHaveTextContent(
      "Este benefício está arquivado.",
    );
    expect(screen.getByTestId("amount-input")).not.toHaveValue("");
    expect(refresh).not.toHaveBeenCalled();
  });

  // Intent 261214, U4 (FR6.5): the dialogs of R14 are the common Sheet, one level up, with Salvar in
  // apricot at the foot and the refusal above it.
  it.each([
    ["benefits-new", "Cadastrar benefício", "benefit-dialog", "benefit-save"],
    ["benefit-rename-vr", "Renomear benefício", "benefit-dialog", "benefit-save"],
    [
      "benefit-recharge-vr",
      "Registrar recarga no VR",
      "benefit-recharge-dialog",
      "benefit-recharge-save",
    ],
  ])("%s opens the common Sheet and gives the focus back", async (opener, name, testId, action) => {
    setup();
    await userEvent.click(screen.getByTestId(opener));
    const dialog = expectOnSheet({ name, testId, level: 1, action });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(document.activeElement?.tagName).toBe("INPUT");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByTestId(testId)).not.toBeInTheDocument());
    expect(screen.getByTestId(opener)).toHaveFocus();
  });

  it("shows a refusal at the foot of the sheet, above Salvar (FR6.5)", async () => {
    const refused = {
      ok: false as const,
      kind: "conflict" as const,
      message: "Este benefício está arquivado.",
    };
    setup({}, { renameAction: vi.fn(async () => refused) });
    await userEvent.click(screen.getByTestId("benefit-rename-vr"));
    await userEvent.click(screen.getByTestId("benefit-save"));
    const error = await screen.findByTestId("benefit-dialog-error");
    expect(error).toHaveAttribute("role", "alert");
    expect(screen.getByTestId("benefit-dialog-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("benefit-save"))).toBe(true);
  });

  it("lists the recharges and deletes one after the confirmation (F3)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("benefit-recharges-vr"));
    const row = await screen.findByTestId("benefit-recharge-row");
    expect(row).toHaveTextContent("05/12/2026");
    expect(row).toHaveTextContent("R$ 800,00");
    await userEvent.click(within(row).getByTestId("benefit-recharge-delete"));
    expect(screen.getByTestId("benefit-recharge-confirm-impact")).toHaveTextContent(
      "Apagar a recarga de R$ 800,00 de 05/12?",
    );
    await userEvent.click(screen.getByTestId("benefit-recharge-confirm-confirm"));
    expect(props.deleteRechargeAction).toHaveBeenCalledWith({
      benefitId: "b-vr",
      rechargeId: "r1",
    });
    expect(await screen.findByTestId("toast")).toHaveTextContent("Recarga apagada.");
  });

  it("asks before archiving, says what happens, and restores an archived one (F7, BR1.6)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("benefit-archive-vr"));
    expect(screen.getByTestId("benefit-archive-confirm-impact")).toHaveTextContent(
      "O VR sai do Pago com e do painel.",
    );
    await userEvent.click(screen.getByTestId("benefit-archive-confirm-confirm"));
    expect(props.archiveAction).toHaveBeenCalledWith({ benefitId: "b-vr" });

    await userEvent.click(screen.getByTestId("benefits-archived"));
    await userEvent.click(screen.getByTestId("benefit-restore-b-va"));
    expect(props.restoreAction).toHaveBeenCalledWith({ benefitId: "b-va" });
  });

  it("says why a restore is refused (BR1.6 kindTaken)", async () => {
    setup(
      {},
      {
        restoreAction: vi.fn(async () => ({
          ok: false as const,
          kind: "conflict" as const,
          message: "Você já tem um VA.",
        })),
      },
    );
    await userEvent.click(screen.getByTestId("benefits-archived"));
    await userEvent.click(screen.getByTestId("benefit-restore-b-va"));
    expect(await screen.findByTestId("benefits-error")).toHaveTextContent("Você já tem um VA.");
  });

  it("shows where the benefit was used in the month, and reads another month (F6, BR1.7)", async () => {
    const props = setup();
    const usage = screen.getByTestId("benefits-usage");
    expect(within(usage).getByText("Onde gastei o VR em dezembro")).toBeInTheDocument();
    expect(screen.getByTestId("benefits-usage-count")).toHaveTextContent("5 usos em dezembro");
    expect(screen.getAllByTestId("category-bar")).toHaveLength(2);
    expect(within(usage).getByText(/^Casa · Mercado/)).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("month-previous"));
    expect(props.loadUsageAction).toHaveBeenCalledWith({ benefitId: "b-vr", month: "2026-11" });
    expect(await screen.findByTestId("benefits-usage-empty")).toHaveTextContent(
      "Os gastos pagos com VR em novembro aparecem aqui.",
    );
  });

  it("keeps the benefits when the use fails, with its own warning and retry (NFR3)", async () => {
    const props = setup({
      usage: { ok: false, error: { code: "UNEXPECTED", message: "x" } } as never,
    });
    expect(screen.getByTestId("benefit-vr")).toBeInTheDocument();
    expect(within(screen.getByTestId("benefits-usage")).getByTestId("error-state")).toBeVisible();
    await userEvent.click(screen.getByTestId("retry-button"));
    await waitFor(() =>
      expect(props.loadUsageAction).toHaveBeenCalledWith({ benefitId: "b-vr", month: "2026-12" }),
    );
  });

  it("shows the warning of the list when the benefits cannot be read", () => {
    setup({ benefits: { ok: false, error: { code: "UNEXPECTED", message: "x" } } as never });
    expect(screen.getByTestId("error-state")).toHaveTextContent(
      "Não foi possível carregar os benefícios.",
    );
    expect(screen.queryByTestId("benefits-new")).not.toBeInTheDocument();
  });
});
