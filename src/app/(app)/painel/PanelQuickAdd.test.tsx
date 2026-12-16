// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR3, FR1.2): the (+) of the panel.
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardV1 } from "@/cards/contracts/cards-port.v1";
import type { PanelRecordContext, RecordOptions } from "@/app/_server/ledger-use-cases";
import type { TransactionItem } from "@/app/_server/use-cases";
import { readLastRecord, rememberLastRecord } from "@/ui-kit/QuickAdd/device-memory";
import type { ActionResult } from "../app-handlers";
import { PanelQuickAdd } from "./PanelQuickAdd";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

// The form is loaded through `next/dynamic` on the first tap (NFR2). Under the full suite with
// coverage that first import can take over a second, so the first wait for the open form gets a
// longer timeout; the default stays for everything else.
const FIRST_OPEN = { timeout: 5_000 };

const PESSOAL = "00000000-0000-4000-8000-0000000000a0";
const CASA = "00000000-0000-4000-8000-0000000000ca";
const NUBANK = "00000000-0000-4000-8000-0000000000cc";
const TRANSPORTE = "00000000-0000-4000-8000-000000000001";
const MORADIA = "00000000-0000-4000-8000-000000000002";

const card: CardV1 = {
  cardId: NUBANK,
  name: "Nubank",
  closingDay: 5,
  role: "owner",
  share: null,
  archived: false,
  currentInvoice: { invoiceMonth: "2026-12", totalCents: 0, status: "open" },
};

const context: PanelRecordContext = {
  organizers: [
    { organizerId: PESSOAL, name: "Pessoal", kind: "personal", activeMemberCount: 1 },
    { organizerId: CASA, name: "Casa", kind: "shared", activeMemberCount: 2 },
  ],
  personalOrganizerId: PESSOAL,
  cards: [card],
};

function optionsOf(organizerId: string): ActionResult<RecordOptions> {
  const name = organizerId === CASA ? "Moradia" : "Transporte";
  const categoryId = organizerId === CASA ? MORADIA : TRANSPORTE;
  return {
    ok: true,
    value: {
      organizerId,
      expense: [{ categoryId, name, kind: "expense", archived: false }],
      people: null,
    },
  };
}

function setup(overrides: Partial<React.ComponentProps<typeof PanelQuickAdd>> = {}) {
  const props = {
    today: "2026-12-09",
    contextAction: vi.fn(async (): Promise<ActionResult<PanelRecordContext>> => ({
      ok: true,
      value: context,
    })),
    recordOptionsAction: vi.fn(async (input: { organizerId: string }) =>
      optionsOf(input.organizerId),
    ),
    recordAction: vi.fn(async (): Promise<ActionResult<TransactionItem>> => ({
      ok: true,
      value: {
        transactionId: "t-1",
        amountCents: 3_000,
        occurredOn: "2026-12-09",
        categoryName: "Transporte",
      },
    })),
    undoAction: vi.fn(async () => ({ ok: true as const, value: { undone: true } })),
    ...overrides,
  };
  render(<PanelQuickAdd {...props} />);
  return props;
}

describe("PanelQuickAdd", () => {
  beforeAll(async () => {
    // Warm the module cache with the same specifier PanelQuickAdd loads on demand, as the browser
    // already has the chunk, so the first tap does not pay the import under a loaded run.
    await import("@/ui-kit/QuickAdd/QuickAdd");
  });

  beforeEach(() => {
    window.localStorage.clear();
    refresh.mockClear();
  });

  it("does not load the form before the (+) is tapped (NFR2)", () => {
    const { contextAction } = setup();
    const fab = screen.getByRole("button", { name: "Registrar lançamento" });
    // Intent 261214 (FR6.3): the one call to action of the panel, in the apricot.
    expect(fab).toHaveClass("bg-accent", "text-accent-foreground", "size-14");
    expect(fab.querySelector("svg")).toHaveAttribute("data-icon", "plus");
    expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument();
    expect(contextAction).not.toHaveBeenCalled();
  });

  it("opens in the organizer of the last record on this device, Casa (FR3.1, FR3.2)", async () => {
    rememberLastRecord({ organizerId: CASA, cardId: null });
    const { recordOptionsAction } = setup();
    await userEvent.click(screen.getByTestId("fab-add"));
    // Intent 261215 (FR3.5): the organizer has its own control; the date is the Quando line.
    expect(await screen.findByTestId("quick-add-context", {}, FIRST_OPEN)).toHaveTextContent(
      /^Casa$/,
    );
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
    expect(recordOptionsAction).toHaveBeenCalledWith({ organizerId: CASA });
    expect(screen.getByTestId("category-chip-Moradia")).toBeInTheDocument();
    expect(screen.getByTestId("record-card")).toHaveValue("");
  });

  it("opens in the Pessoal without a memory, or when the remembered one is gone (FR3.2)", async () => {
    rememberLastRecord({ organizerId: "00000000-0000-4000-8000-0000000000ff", cardId: null });
    setup();
    await userEvent.click(screen.getByTestId("fab-add"));
    expect(await screen.findByTestId("quick-add-context", {}, FIRST_OPEN)).toHaveTextContent(
      /^Pessoal$/,
    );
  });

  it("stays on the panel after a record, shows the toast and reads the panel again (FR3.3)", async () => {
    const { recordAction, undoAction } = setup();
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.type(await screen.findByTestId("amount-input", {}, FIRST_OPEN), "3000");
    await userEvent.click(screen.getByTestId("category-chip-Transporte"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(recordAction).toHaveBeenCalledWith(
      expect.objectContaining({ organizerId: PESSOAL, amountCents: 3_000, categoryId: TRANSPORTE }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto registrado.");
    expect(screen.queryByTestId("toast-invoice")).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(readLastRecord()).toEqual({ organizerId: PESSOAL, cardId: null });
    await userEvent.click(screen.getByTestId("toast-undo"));
    await waitFor(() =>
      expect(undoAction).toHaveBeenCalledWith({ organizerId: PESSOAL, transactionId: "t-1" }),
    );
    expect(await screen.findByText("Registro desfeito.")).toBeInTheDocument();
  });

  it("offers Ver fatura after a purchase on a card, next to Desfazer (FR1.1, FR1.2)", async () => {
    setup();
    await userEvent.click(screen.getByTestId("fab-add"));
    await userEvent.selectOptions(await screen.findByTestId("record-card", {}, FIRST_OPEN), NUBANK);
    await userEvent.type(screen.getByTestId("amount-input"), "3000");
    await userEvent.click(screen.getByTestId("category-chip-Transporte"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "Compra lançada na fatura de jan/2027.",
    );
    expect(screen.getByTestId("toast-invoice")).toHaveAttribute(
      "href",
      `/cartoes/${NUBANK}/fatura?mes=2027-01`,
    );
    expect(screen.getByTestId("toast-undo")).toBeInTheDocument();
  });

  it("shows the message with the code and does not open the form when loading fails", async () => {
    setup({
      contextAction: vi.fn(async (): Promise<ActionResult<PanelRecordContext>> => ({
        ok: false,
        kind: "unexpected",
        message: "Algo deu errado. Tente de novo.",
        correlationId: "abc-123",
      })),
    });
    await userEvent.click(screen.getByTestId("fab-add"));
    expect(await screen.findByTestId("panel-record-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo. Código: abc-123",
    );
    expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument();
  });

  it("shows the unexpected message when the categories cannot be read or the call throws", async () => {
    const contextAction = vi
      .fn<() => Promise<ActionResult<PanelRecordContext>>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ ok: true, value: context });
    setup({
      contextAction,
      recordOptionsAction: vi.fn(async () => ({
        ok: false as const,
        kind: "not_found" as const,
        message: "Não encontrado.",
      })),
    });
    await userEvent.click(screen.getByTestId("fab-add"));
    expect(await screen.findByTestId("panel-record-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
    await userEvent.click(screen.getByTestId("fab-add"));
    await waitFor(() =>
      expect(screen.getByTestId("panel-record-error")).toHaveTextContent("Não encontrado."),
    );
    expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument();
  });
});

describe("PanelQuickAdd from [Lançar gasto] of R14 (intent 261206, U7: F4.1)", () => {
  const VR = "00000000-0000-4000-8000-0000000000b1";
  const launch = {
    benefitId: VR,
    label: "Lançar gasto",
    ariaLabel: "Lançar gasto pago com VR",
    testId: "benefit-launch-vr",
  };
  const withBenefit = (): ActionResult<PanelRecordContext> => ({
    ok: true,
    value: {
      ...context,
      benefits: [{ benefitId: VR, kind: "vr", name: "VR", archived: false, balanceCents: 0 }],
    },
  });

  beforeAll(async () => {
    await import("@/ui-kit/QuickAdd/QuickAdd");
  });

  beforeEach(() => {
    window.localStorage.clear();
    refresh.mockClear();
  });

  it("shows an inline button instead of the (+)", () => {
    setup({ launch });
    expect(screen.getByRole("button", { name: "Lançar gasto pago com VR" })).toBeInTheDocument();
    expect(screen.queryByTestId("fab-add")).not.toBeInTheDocument();
  });

  it("opens the quick record with the benefit already chosen and sends it", async () => {
    const { recordAction } = setup({ launch, contextAction: vi.fn(async () => withBenefit()) });
    await userEvent.click(screen.getByTestId("benefit-launch-vr"));
    expect(await screen.findByTestId("paid-with-vr", {}, FIRST_OPEN)).toBeChecked();
    await userEvent.type(screen.getByTestId("amount-input"), "2500");
    await userEvent.click(screen.getByTestId("category-chip-Transporte"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(recordAction).toHaveBeenCalledWith(
      expect.objectContaining({ organizerId: PESSOAL, amountCents: 2_500, paidWithBenefitId: VR }),
    );
  });

  it("without the benefit among the active ones, opens with Conta ou cartão", async () => {
    setup({ launch });
    await userEvent.click(screen.getByTestId("benefit-launch-vr"));
    expect(await screen.findByTestId("quick-add", {}, FIRST_OPEN)).toBeInTheDocument();
    expect(screen.queryByTestId("paid-with-vr")).not.toBeInTheDocument();
  });

  it("shows a failure to open next to the button", async () => {
    setup({
      launch,
      contextAction: vi.fn(async (): Promise<ActionResult<PanelRecordContext>> => ({
        ok: false,
        kind: "not_found",
        message: "Não encontrado.",
      })),
    });
    await userEvent.click(screen.getByTestId("benefit-launch-vr"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não encontrado.");
  });
});
