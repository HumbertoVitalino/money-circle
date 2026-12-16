// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EditScreenData } from "@/app/_server/ledger-use-cases";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent, expectOnSheet } from "@/testing/sheet-expectations";
import { centsToInput, EditScreen, type EditScreenProps, installmentShare } from "./EditScreen";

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
    ownership: null,
    recurring: type === "occurrence",
    installment: type === "installment" ? { number: 3, count: 10 } : null,
    card: type === "installment" ? { cardId: "c", invoiceMonth: "2026-03" } : null,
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
    ownership: null,
    people: null,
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
  it("intent 261214: has one h1, Editar, and Salvar as the only apricot action (FR6.1, FR6.2)", () => {
    setup("single");
    expectScreenTitle("Editar");
    expectOnlyAccent("edit-save");
    expect(screen.getByTestId("edit-back")).toHaveClass("min-h-11");
  });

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
    await userEvent.type(screen.getByTestId("amount-input"), "210000");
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

  // Intent 261214, U4 (FR6.5): the scope dialog is the common Sheet, with Continuar at its foot.
  it("asks the scope on the common Sheet, level 0, with Continuar in apricot at its foot", async () => {
    const props = setup("occurrence");
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "2100000");
    await userEvent.click(screen.getByTestId("edit-save"));
    await screen.findByTestId("scope-dialog");
    expectOnSheet({
      name: "Alterar este recorrente",
      testId: "scope-dialog",
      level: 0,
      action: "scope-continue",
    });
    expect(screen.getByTestId("save-scope-only")).toHaveFocus();
    await userEvent.click(screen.getByTestId("scope-cancel"));
    await waitFor(() => expect(screen.queryByTestId("scope-dialog")).not.toBeInTheDocument());
    expect(props.editAction).not.toHaveBeenCalled();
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

  it("in 'Valor da parcela', shows each installment and saves the total (intent 261209, FR4.1, FR4.2)", async () => {
    const props = setup("installment");
    expect(screen.getByTestId("edit-amount-mode-total")).toBeChecked();
    expect(screen.getByRole("textbox", { name: "Valor em reais" })).toHaveValue("1.500,00");
    await userEvent.click(screen.getByTestId("edit-amount-mode-installment"));
    const field = screen.getByRole("textbox", { name: "Valor da parcela em reais" });
    expect(field).toHaveAttribute("id", "edit-amount");
    expect(field).toHaveValue("150,00");
    expect(screen.getByTestId("edit-installment-total")).toHaveTextContent("Total: R$ 1.500,00");
    expect(screen.queryByTestId("edit-installment-rest")).not.toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, "20000");
    expect(screen.getByTestId("edit-installment-total")).toHaveTextContent("Total: R$ 2.000,00");
    await userEvent.click(screen.getByTestId("edit-save"));
    await waitFor(() =>
      expect(props.editPurchaseAction).toHaveBeenCalledWith(
        expect.objectContaining({ installmentCount: 10, totalAmountCents: 200_000 }),
      ),
    );
  });

  it("says the rest goes to the last installment and goes back to the total (FR4.1, NFR5)", async () => {
    setup("installment");
    await userEvent.selectOptions(screen.getByTestId("edit-installment-count"), "7");
    await userEvent.click(screen.getByTestId("edit-amount-mode-installment"));
    // R$ 1.500,00 in 7: 214,28 each, 0,04 left for the last one.
    expect(screen.getByTestId("amount-input")).toHaveValue("214,28");
    expect(screen.getByTestId("edit-installment-rest")).toHaveTextContent(
      "Parcelas de R$ 214,28; o resto, R$ 0,04, fica na última parcela.",
    );
    expect(screen.getByTestId("edit-installment-total")).toHaveTextContent("Total: R$ 1.500,00");
    await userEvent.click(screen.getByTestId("edit-amount-mode-total"));
    expect(screen.getByRole("textbox", { name: "Valor em reais" })).toHaveValue("1.500,00");
  });

  it("refuses a total over the maximum typed by installment (FR4.3)", async () => {
    const props = setup("installment");
    await userEvent.click(screen.getByTestId("edit-amount-mode-installment"));
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "100000000");
    expect(screen.getByTestId("edit-amount-hint")).toHaveTextContent(
      "O total das parcelas passa do valor máximo de R$ 9.999.999,99",
    );
    expect(screen.getByTestId("amount-input")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    expect(props.editPurchaseAction).not.toHaveBeenCalled();
  });

  it("splits a total into installments rounded down in integer cents", () => {
    expect(installmentShare(150_000, 7)).toEqual({ cents: 21_428, rest: 4 });
    expect(installmentShare(30_000, 3)).toEqual({ cents: 10_000, rest: 0 });
    expect(installmentShare(100, 0)).toEqual({ cents: 0, rest: 0 });
    expect(installmentShare(Number.NaN, 3)).toEqual({ cents: 0, rest: 0 });
  });

  it("writes the amount field from integer cents", () => {
    expect(centsToInput(31_240)).toBe("312,40");
    expect(centsToInput(1)).toBe("0,01");
    expect(centsToInput(999_999_999)).toBe("9.999.999,99");
  });
});

// Intent 261206, U3 (BR1.4, BR3.4, BR4.1, BR5.3, BR9.2; NFR3.16): "De quem é", the answers of
// the named person and the decision on a refused expense, on the edit screen (T6).
const ANA = "11111111-1111-4111-8111-111111111111";
const RAFA = "22222222-2222-4222-8222-222222222222";
const BIA = "33333333-3333-4333-8333-333333333333";
const ok = () => vi.fn(async () => ({ ok: true as const, value: {} as never }));

function withOwnership(
  type: "single" | "occurrence" | "installment",
  stored: Partial<NonNullable<EditScreenData["ownership"]>> | null,
  viewer = ANA,
): EditScreenData {
  const base = data(type);
  if (stored === null) return base;
  return {
    ...base,
    ownership: {
      ownership: "split",
      authorMembershipId: ANA,
      ownerMembershipId: null,
      confirmationStatus: null,
      confirmationRevision: 0,
      ownerEnded: false,
      authorName: "Ana",
      ownerName: null,
      viewerMembershipId: viewer,
      ...stored,
    },
    people: {
      viewerMembershipId: viewer,
      activeMembers: [
        { membershipId: ANA, name: "Ana" },
        { membershipId: RAFA, name: "Rafa" },
      ],
    },
  };
}

const namedRafa = (status: "pending" | "confirmed" | "refused", revision = 0) => ({
  ownership: "member" as const,
  ownerMembershipId: RAFA,
  ownerName: "Rafa",
  confirmationStatus: status,
  confirmationRevision: revision,
});

describe("EditScreen: De quem é (intent 261206 U3, T6)", () => {
  it("lists the options from the viewer's point of view and saves a change of only the choice through ownershipAction", async () => {
    const ownershipAction = ok();
    const props = setup("single", { data: withOwnership("single", {}), ownershipAction });
    expect(screen.getByRole("radiogroup", { name: "De quem é" })).toBeInTheDocument();
    expect(screen.getByTestId("edit-ownership-split")).toBeChecked();
    expect(screen.getByLabelText("Só minha")).toBeInTheDocument();
    expect(screen.getByTestId("edit-save")).toBeDisabled();
    await userEvent.click(screen.getByTestId(`edit-ownership-member-${RAFA}`));
    // BR9.1: the sentence of the confirmation.
    expect(screen.getByTestId("edit-ownership-sentence")).toHaveTextContent(
      "Rafa precisa confirmar este gasto. Até lá ele não desconta de ninguém.",
    );
    await userEvent.click(screen.getByTestId("edit-save"));
    await waitFor(() =>
      expect(ownershipAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        ownership: { ownership: "member", ownerMembershipId: RAFA },
      }),
    );
    expect(props.editAction).not.toHaveBeenCalled();
  });

  it("sends the choice with the other changes, and for a recurring with the chosen scope (BR5.3)", async () => {
    const ownershipAction = ok();
    const props = setup("occurrence", {
      data: withOwnership("occurrence", { ownership: "author" }),
      ownershipAction,
    });
    await userEvent.click(screen.getByTestId("edit-ownership-split"));
    await userEvent.click(screen.getByTestId("edit-save"));
    await userEvent.click(await screen.findByTestId("save-scope-forward"));
    await userEvent.click(screen.getByTestId("scope-continue"));
    await waitFor(() =>
      expect(props.editAction).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: "forward",
          ownership: { ownership: "split", ownerMembershipId: null },
        }),
      ),
    );
    expect(ownershipAction).not.toHaveBeenCalled();
  });

  it("warns that the named person confirms again when someone else changes the amount of a confirmed expense (BR3.4)", async () => {
    setup("single", { data: withOwnership("single", namedRafa("confirmed")) });
    expect(screen.queryByTestId("edit-ownership-reconfirm")).not.toBeInTheDocument();
    const amount = screen.getByTestId("amount-input");
    await userEvent.clear(amount);
    await userEvent.type(amount, "5000000");
    expect(screen.getByTestId("edit-ownership-reconfirm")).toHaveTextContent(
      "Rafa vai precisar confirmar este gasto de novo.",
    );
    expect(screen.getByRole("radiogroup", { name: "De quem é" })).toHaveAccessibleDescription(
      "Rafa vai precisar confirmar este gasto de novo.",
    );
  });

  it("gives the named person Confirmar with the revision she read, then says the result (BR2.3, BR9.2; NFR3.16)", async () => {
    refresh.mockReset();
    const confirmAction = ok();
    setup("single", {
      data: withOwnership("single", namedRafa("pending", 3), RAFA),
      confirmAction,
      refuseAction: ok(),
    });
    expect(screen.getByTestId("confirm-panel")).toHaveTextContent("Ana lançou este gasto");
    expect(screen.getByTestId("confirm-revision")).toHaveValue("3");
    await userEvent.click(screen.getByTestId("confirm-expense"));
    await waitFor(() =>
      expect(confirmAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        revision: 3,
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto confirmado.");
    expect(screen.getByTestId("edit-notice")).toHaveTextContent("Gasto confirmado.");
    expect(refresh).toHaveBeenCalled();
  });

  it("asks before Recusar and sends the refusal (BR2.4, BR9.2)", async () => {
    const refuseAction = ok();
    setup("single", {
      data: withOwnership("single", namedRafa("pending", 1), RAFA),
      confirmAction: ok(),
      refuseAction,
    });
    await userEvent.click(screen.getByTestId("refuse-expense"));
    expect(screen.getByTestId("refuse-dialog-impact")).toHaveTextContent(
      "Recusar este gasto? Quem lançou vai decidir o que fazer com ele.",
    );
    expect(refuseAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("refuse-dialog-confirm"));
    await waitFor(() =>
      expect(refuseAction).toHaveBeenCalledWith(expect.objectContaining({ revision: 1 })),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Gasto recusado.");
  });

  it("shows the CONFLICT of a stale answer and keeps the screen (NFR3.16)", async () => {
    const stale = "O gasto mudou depois que você abriu. Confira o valor e responda de novo.";
    setup("single", {
      data: withOwnership("single", namedRafa("pending", 2), RAFA),
      confirmAction: vi.fn(async () => ({
        ok: false as const,
        kind: "conflict" as const,
        reason: "confirmation.stale",
        message: stale,
      })),
      refuseAction: ok(),
    });
    await userEvent.click(screen.getByTestId("confirm-expense"));
    expect(await screen.findByTestId("edit-error")).toHaveTextContent(stale);
    expect(screen.queryByTestId("edit-retry")).not.toBeInTheDocument();
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("gives no answer buttons to the author or to someone else (BR2.2)", () => {
    setup("single", {
      data: withOwnership("single", namedRafa("pending")),
      confirmAction: ok(),
      refuseAction: ok(),
    });
    expect(screen.queryByTestId("confirm-panel")).not.toBeInTheDocument();
    cleanup();
    setup("single", {
      data: withOwnership("single", namedRafa("pending"), BIA),
      confirmAction: ok(),
      refuseAction: ok(),
    });
    expect(screen.queryByTestId("confirm-panel")).not.toBeInTheDocument();
  });

  it("gives the author of a refused expense Fica só minha, Dividir and Apagar (BR4.1)", async () => {
    const decideRefusedAction = ok();
    const props = setup("single", {
      data: withOwnership("single", namedRafa("refused")),
      decideRefusedAction,
    });
    expect(screen.getByTestId("refused-panel")).toHaveTextContent("Rafa recusou este gasto.");
    await userEvent.click(screen.getByTestId("refused-keep-mine"));
    await waitFor(() =>
      expect(decideRefusedAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
        decision: "author",
      }),
    );
    await userEvent.click(screen.getByTestId("refused-delete"));
    await userEvent.click(screen.getByTestId("delete-dialog-confirm"));
    await waitFor(() =>
      expect(props.deleteAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        transactionId: TX,
      }),
    );
  });

  it("asks only this month or this and the next before deciding a refused recurring (BR5.3)", async () => {
    const decideRefusedAction = ok();
    setup("occurrence", {
      data: withOwnership("occurrence", { ...namedRafa("refused"), ownerEnded: true }),
      decideRefusedAction,
    });
    expect(screen.getByTestId("refused-panel")).toHaveTextContent("ex-membro saiu do organizador");
    await userEvent.click(screen.getByTestId("refused-split"));
    await userEvent.click(await screen.findByTestId("save-scope-forward"));
    await userEvent.click(screen.getByTestId("scope-continue"));
    await waitFor(() =>
      expect(decideRefusedAction).toHaveBeenCalledWith(
        expect.objectContaining({ decision: "split", scope: "forward" }),
      ),
    );
  });

  it("says the name of the person who left while the screen was open (NFR7.14)", async () => {
    setup("single", {
      data: withOwnership("single", {}),
      ownershipAction: vi.fn(async () => ({
        ok: false as const,
        kind: "validation" as const,
        reason: "ownership.memberInvalid",
        message: "Essa pessoa não está mais no organizador.",
      })),
    });
    await userEvent.click(screen.getByTestId(`edit-ownership-member-${RAFA}`));
    await userEvent.click(screen.getByTestId("edit-save"));
    expect(await screen.findByTestId("edit-error")).toHaveTextContent(
      "Rafa não está mais no organizador.",
    );
  });

  it("shows no choice in Pessoal (BR1.2)", () => {
    setup("single", { data: withOwnership("single", null) });
    expect(screen.queryByTestId("edit-ownership")).not.toBeInTheDocument();
    expect(screen.queryByTestId("confirm-panel")).not.toBeInTheDocument();
  });
});
