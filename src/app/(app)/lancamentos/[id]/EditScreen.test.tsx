// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EditScreenData } from "@/app/_server/ledger-use-cases";
import { centsToInput, EditScreen, type EditScreenProps } from "./EditScreen";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

beforeEach(() => {
  push.mockReset();
});

const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const TX = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const MORADIA = "00000000-0000-4000-8000-000000000001";
const MERCADO = "00000000-0000-4000-8000-000000000002";

function data(type: "single" | "occurrence" | "installment"): EditScreenData {
  const transaction = {
    transactionId: TX,
    organizerId: ORGANIZER,
    kind: "expense" as const,
    amountCents: type === "installment" ? 15_000 : 210_000,
    categoryId: MORADIA,
    occurredOn: "2026-03-10",
    description: type === "installment" ? "Geladeira" : null,
    authorMembershipId: "m",
    splitMode: null,
    recurring: type === "occurrence",
    installment: type === "installment" ? { number: 3, count: 10 } : null,
  };
  const base = { transaction, createdAt: "2026-03-10T15:00:00.000Z" };
  const editable =
    type === "single"
      ? { ...base, type: "single" as const }
      : type === "occurrence"
        ? {
            ...base,
            type: "occurrence" as const,
            seriesId: "s",
            occurrenceMonth: "2026-03",
            startMonth: "2026-01",
          }
        : {
            ...base,
            type: "installment" as const,
            purchase: {
              purchaseId: "p",
              totalAmountCents: 150_000,
              installmentCount: 10,
              purchasedOn: "2026-01-02",
              categoryId: MORADIA,
              description: "Geladeira",
              cardId: "c",
              firstMonth: "2026-01",
              lastMonth: "2026-10",
              installmentCents: 15_000,
              lastInstallmentCents: 15_000,
            },
          };
  return {
    organizer: { organizerId: ORGANIZER, name: "Casa", kind: "shared", activeMemberCount: 2 },
    editable,
    categoryName: "Moradia",
    categories: [
      { categoryId: MORADIA, name: "Moradia", kind: "expense", archived: false },
      { categoryId: MERCADO, name: "Mercado", kind: "expense", archived: false },
    ],
    author: "Ana",
    cardName: type === "installment" ? "Nubank" : null,
    cards: [],
  };
}

function setup(
  type: "single" | "occurrence" | "installment",
  overrides: Partial<EditScreenProps> = {},
) {
  const props: EditScreenProps = {
    data: data(type),
    today: "2026-03-20",
    editAction: vi.fn(async () => ({ ok: true as const, value: {} as never })),
    editPurchaseAction: vi.fn(async () => ({ ok: true as const, value: {} as never })),
    deleteAction: vi.fn(async () => ({
      ok: true as const,
      value: { deleted: "transaction" as const, count: 1 },
    })),
    deletePurchaseAction: vi.fn(async () => ({
      ok: true as const,
      value: { deleted: "purchase" as const, count: 10 },
    })),
    ...overrides,
  };
  render(<EditScreen {...props} />);
  return props;
}

describe("EditScreen (T6, BR14.5, BR14.6)", () => {
  it("starts with Salvar disabled and the registered line, and saves the changes", async () => {
    const props = setup("single");
    expect(screen.getByTestId("amount-input")).toHaveValue("2.100,00");
    expect(screen.getByTestId("edit-registered")).toHaveTextContent("Registrado por Ana em 10/03");
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    await userEvent.selectOptions(screen.getByTestId("edit-category"), MERCADO);
    await userEvent.type(screen.getByTestId("edit-description"), "Mercado do mês");
    await userEvent.click(screen.getByTestId("edit-save"));
    await waitFor(() =>
      expect(props.editAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        amountCents: 210_000,
        categoryId: MERCADO,
        occurredOn: "2026-03-10",
        description: "Mercado do mês",
      }),
    );
    expect(push).toHaveBeenCalledWith("/inicio");
  });

  it("asks Descartar alterações? when leaving with changes", async () => {
    setup("single");
    await userEvent.type(screen.getByTestId("edit-description"), "x");
    await userEvent.click(screen.getByTestId("edit-back"));
    expect(await screen.findByTestId("discard-dialog")).toHaveTextContent("Descartar alterações?");
    expect(screen.getByTestId("discard-dialog-cancel")).toHaveTextContent("Continuar editando");
    await userEvent.click(screen.getByTestId("discard-dialog-cancel"));
    await waitFor(() => expect(screen.queryByTestId("discard-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("edit-description")).toHaveValue("x");
    expect(push).not.toHaveBeenCalledWith("/inicio");
  });

  it("deletes after the confirmation that says what goes away", async () => {
    const props = setup("single");
    await userEvent.click(screen.getByTestId("edit-delete"));
    expect(screen.getByTestId("delete-dialog")).toHaveTextContent("Excluir este lançamento?");
    await userEvent.click(screen.getByTestId("delete-dialog-confirm"));
    await waitFor(() =>
      expect(props.deleteAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
      }),
    );
  });

  it("keeps what was typed and offers Tentar de novo when the network fails (NFR9.20)", async () => {
    const editAction = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true, value: {} });
    setup("single", { editAction });
    await userEvent.type(screen.getByTestId("edit-description"), "Feira");
    await userEvent.click(screen.getByTestId("edit-save"));
    expect(await screen.findByTestId("edit-error")).toHaveTextContent(
      "Não foi possível salvar. Seu lançamento continua aqui.",
    );
    expect(screen.getByTestId("edit-description")).toHaveValue("Feira");
    await userEvent.click(screen.getByTestId("edit-retry"));
    await waitFor(() => expect(editAction).toHaveBeenCalledTimes(2));
  });
});

describe("EditScreen of an occurrence (BR15.3, BR15.4, BR15.7)", () => {
  it("asks Só este mês or Este e os próximos before saving", async () => {
    const props = setup("occurrence");
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "2100");
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    await userEvent.type(screen.getByTestId("amount-input"), "0");
    await userEvent.click(screen.getByTestId("edit-save"));
    expect(await screen.findByTestId("scope-dialog")).toHaveTextContent("O que deve mudar?");
    await userEvent.click(screen.getByTestId("save-scope-forward"));
    await userEvent.click(screen.getByTestId("scope-continue"));
    await waitFor(() =>
      expect(props.editAction).toHaveBeenCalledWith(
        expect.objectContaining({ amountCents: 2_100_000, scope: "forward" }),
      ),
    );
  });

  it("asks the scope when deleting", async () => {
    const props = setup("occurrence");
    await userEvent.click(screen.getByTestId("edit-delete"));
    await userEvent.click(screen.getByTestId("delete-scope-forward"));
    await userEvent.click(screen.getByTestId("delete-dialog-confirm"));
    await waitFor(() =>
      expect(props.deleteAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        scope: "forward",
      }),
    );
  });
});

describe("EditScreen of an installment (BR17.6, BR17.7)", () => {
  it("opens the whole purchase and saves it for every installment", async () => {
    const props = setup("installment");
    expect(screen.getByTestId("purchase-summary")).toHaveTextContent("Geladeira · 3/10");
    expect(screen.getByTestId("purchase-summary")).toHaveTextContent("em 10x no Nubank");
    expect(screen.getByTestId("purchase-summary")).toHaveTextContent("jan/2026 a out/2026");
    expect(screen.getByTestId("purchase-summary")).toHaveTextContent(
      "Alterar vale para as 10 parcelas",
    );
    await userEvent.selectOptions(screen.getByTestId("edit-installment-count"), "12");
    await userEvent.click(screen.getByTestId("edit-save"));
    await waitFor(() =>
      expect(props.editPurchaseAction).toHaveBeenCalledWith(
        expect.objectContaining({
          purchaseId: "p",
          installmentCount: 12,
          totalAmountCents: 150_000,
        }),
      ),
    );
  });

  it("deletes the whole purchase, saying how many installments go away", async () => {
    const props = setup("installment");
    await userEvent.click(screen.getByTestId("edit-delete"));
    expect(screen.getByTestId("delete-dialog")).toHaveTextContent("Excluir compra (10 parcelas)?");
    await userEvent.click(screen.getByTestId("delete-dialog-confirm"));
    await waitFor(() => expect(props.deletePurchaseAction).toHaveBeenCalled());
  });

  it("writes the amount field from integer cents", () => {
    expect(centsToInput(31_240)).toBe("312,40");
    expect(centsToInput(1)).toBe("0,01");
    expect(centsToInput(999_999_999)).toBe("9.999.999,99");
  });
});

// U6 (BR20.7, AC5.3.2, NFR8.6): "Dividida / Individual" on the edit screen (T6).
function withSplit(
  type: "single" | "occurrence" | "installment",
  splitMode: "split" | "individual" | null,
  organizer: Partial<EditScreenData["organizer"]> = {},
): EditScreenData {
  const base = data(type);
  return {
    ...base,
    organizer: { ...base.organizer, ...organizer },
    editable: {
      ...base.editable,
      transaction: { ...base.editable.transaction, splitMode },
    } as EditScreenData["editable"],
  };
}

describe("EditScreen: split mark (U6, T6)", () => {
  it("shows the mark of the expense and saves a change of only the mark through splitModeAction", async () => {
    const splitModeAction = vi.fn(async () => ({ ok: true as const, value: {} as never }));
    const props = setup("single", { data: withSplit("single", "split"), splitModeAction });
    expect(screen.getByRole("group", { name: "Divisão da despesa" })).toBeInTheDocument();
    expect(screen.getByTestId("edit-split-mode-split")).toBeChecked();
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    await userEvent.click(screen.getByTestId("edit-split-mode-individual"));
    expect(screen.getByTestId("edit-save")).toBeEnabled();
    await userEvent.click(screen.getByTestId("edit-save"));
    await waitFor(() =>
      expect(splitModeAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        splitMode: "individual",
      }),
    );
    expect(props.editAction).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/inicio");
  });

  it("sends the mark with the other changes, and for a recurring with the chosen scope", async () => {
    const splitModeAction = vi.fn();
    const props = setup("occurrence", {
      data: withSplit("occurrence", "individual"),
      splitModeAction,
    });
    await userEvent.click(screen.getByTestId("edit-split-mode-split"));
    await userEvent.click(screen.getByTestId("edit-save"));
    expect(await screen.findByTestId("scope-dialog")).toHaveTextContent("O que deve mudar?");
    await userEvent.click(screen.getByTestId("scope-continue"));
    await waitFor(() =>
      expect(props.editAction).toHaveBeenCalledWith(
        expect.objectContaining({ scope: "only", splitMode: "split" }),
      ),
    );
    expect(splitModeAction).not.toHaveBeenCalled();
  });

  it("shows no mark in Pessoal, with a single active member or for a transaction without a mark", () => {
    setup("single", { data: withSplit("single", null) });
    expect(screen.queryByTestId("edit-split-mode")).not.toBeInTheDocument();
    cleanup();
    setup("single", { data: withSplit("single", "split", { activeMemberCount: 1 }) });
    expect(screen.queryByTestId("edit-split-mode")).not.toBeInTheDocument();
    cleanup();
    setup("single", {
      data: withSplit("single", "split", { kind: "personal", activeMemberCount: 1 }),
    });
    expect(screen.queryByTestId("edit-split-mode")).not.toBeInTheDocument();
  });
});
