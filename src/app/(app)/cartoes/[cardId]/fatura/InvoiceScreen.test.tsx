// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InvoiceItemV1, InvoiceV1 } from "@/cards/contracts/cards-port.v1";
import { expectEmptyList } from "@/testing/screen-expectations";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { InvoiceRecordForm } from "@/ui-kit/InvoiceRecordForm/InvoiceRecordForm";
import { InvoiceScreen } from "./InvoiceScreen";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const CARD = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const TODAY = "2026-12-09";

const item = (over: Partial<InvoiceItemV1>): InvoiceItemV1 => ({
  transactionId: "t1",
  occurredOn: "2026-11-28",
  description: "Mercado",
  categoryId: "c1",
  amountCents: 30_000,
  installment: null,
  organizerId: "casa",
  organizerName: "Casa",
  organizerKind: "shared",
  ownership: "split",
  ownerDisplayName: null,
  confirmationStatus: null,
  ...over,
});

const OWNER: InvoiceV1 = {
  cardId: CARD,
  invoiceMonth: "2026-12",
  cardName: "Nubank",
  role: "owner",
  activeShareLabel: "Ana",
  totalCents: 50_000,
  visibleItems: [
    item({}),
    item({
      transactionId: "t2",
      description: "Sofá",
      amountCents: 10_000,
      installment: { number: 2, count: 5 },
      ownership: "member",
      ownerDisplayName: "Ana",
      confirmationStatus: "pending",
    }),
  ],
  notVisibleSumCents: 10_000,
  guestShareCents: 25_000,
  guestSharePartial: true,
  waitingOrganizers: [{ organizerId: "casa", name: "Casa" }],
  paidCents: 20_000,
  transferredCents: 5_000,
  status: "partially-paid",
  leftToPayCents: 30_000,
  leftToTransferCents: 20_000,
  payments: [{ paymentId: "p1", paidOn: "2026-12-05", amountCents: 20_000, mine: true }],
  transfers: [
    {
      transferId: "x1",
      transferredOn: "2026-12-06",
      amountCents: 5_000,
      recordedByLabel: "Ana",
      mine: false,
      current: true,
    },
  ],
  canRecordPayment: true,
  canRecordTransfer: true,
};

const GUEST: InvoiceV1 = {
  ...OWNER,
  role: "guest",
  activeShareLabel: "Rafa",
  payments: [{ ...OWNER.payments[0]!, mine: false }],
  transfers: [{ ...OWNER.transfers[0]!, recordedByLabel: "você", mine: true }],
  canRecordPayment: false,
};

const ok = <T,>(value: T) => ({ ok: true as const, value });

function setup(invoice: InvoiceV1 = OWNER) {
  const actions = {
    payAction: vi.fn(async () => ok({ recordId: "p2", replayed: false, overCents: 0 })),
    transferAction: vi.fn(async () => ok({ recordId: "x2", replayed: false, overCents: 0 })),
    deletePaymentAction: vi.fn(async () => ok(undefined)),
    deleteTransferAction: vi.fn(async () => ok(undefined)),
  };
  render(<InvoiceScreen invoice={invoice} today={TODAY} {...actions} />);
  return actions;
}

beforeEach(() => {
  refresh.mockClear();
});

describe("InvoiceScreen (R12; intent 261206, U5: F10 to F12)", () => {
  it("puts the header with the total and the situation before the list (NFR1.53)", () => {
    setup();
    const summary = screen.getByTestId("invoice-summary");
    expect(screen.getByTestId("invoice-total")).toHaveTextContent("R$ 500,00");
    expect(screen.getByTestId("invoice-status")).toHaveTextContent(
      "Situação: paga em parte · fatura de dezembro 2026",
    );
    expect(screen.getByTestId("invoice-paid")).toHaveTextContent("R$ 200,00");
    expect(screen.getByTestId("invoice-left-to-pay")).toHaveTextContent("R$ 300,00");
    const items = screen.getByTestId("invoice-items");
    expect(summary.compareDocumentPosition(items) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the owner the guest's part, the partial note, the summed line and her actions", () => {
    setup();
    expect(screen.getByTestId("invoice-guest-share")).toHaveTextContent("R$ 250,00");
    expect(screen.getByText("Parte de Ana")).toBeInTheDocument();
    expect(screen.getByTestId("invoice-left-to-transfer")).toHaveTextContent("R$ 200,00");
    expect(screen.getByTestId("invoice-partial")).toHaveTextContent(
      "Parte parcial: a Divisão de Casa ainda espera",
    );
    expect(screen.getByTestId("invoice-summed")).toHaveTextContent(
      "Pessoal de Ana (somado)R$ 100,00",
    );
    const [first, second] = screen.getAllByTestId("invoice-item");
    expect(first).toHaveTextContent("28/11MercadoDividida");
    expect(second).toHaveTextContent("Sofá · parcela 2 de 5");
    expect(second).toHaveTextContent("Só de Ana · aguardando confirmação");
    expect(screen.getByTestId("invoice-pay-open")).toHaveTextContent("Registrar pagamento");
    expect(screen.getByTestId("invoice-transfer-open")).toBeInTheDocument();
    // Her payment has [Apagar]; the guest's transfer does not.
    expect(screen.getByTestId("invoice-payment-delete")).toBeInTheDocument();
    expect(screen.queryByTestId("invoice-transfer-delete")).not.toBeInTheDocument();
  });

  it("never offers the guest [Registrar pagamento] (BR5.1)", () => {
    setup(GUEST);
    expect(screen.queryByTestId("invoice-pay-open")).not.toBeInTheDocument();
    expect(screen.getByTestId("invoice-transfer-open")).toHaveTextContent("Registrar repasse");
    expect(screen.getByText("Sua parte")).toBeInTheDocument();
    expect(screen.getByTestId("invoice-summed")).toHaveTextContent(
      "Outras compras do cartão (somado)",
    );
    expect(screen.queryByTestId("invoice-payment-delete")).not.toBeInTheDocument();
    expect(screen.getByTestId("invoice-transfer-delete")).toBeInTheDocument();
  });

  it("shows neither form without an active share and an empty invoice", () => {
    setup({
      ...OWNER,
      activeShareLabel: null,
      totalCents: 0,
      visibleItems: [],
      notVisibleSumCents: 0,
      guestSharePartial: false,
      waitingOrganizers: [],
      payments: [],
      transfers: [],
      canRecordTransfer: false,
    });
    expect(screen.queryByTestId("invoice-share")).not.toBeInTheDocument();
    expect(screen.queryByTestId("invoice-transfer-open")).not.toBeInTheDocument();
    const empty = expectEmptyList("As compras desta fatura aparecem aqui.");
    expect(screen.getByTestId("invoice-empty")).toContainElement(empty);
  });

  it("intent 261214: the total is large in the highlight card, in the colour of the text (FR6.1, FR6.2)", () => {
    setup();
    expect(screen.getByTestId("invoice-summary")).toHaveClass("bg-card-hero", "rounded-card");
    const total = screen.getByTestId("invoice-total");
    expect(total).toHaveClass("type-amount-hero");
    expect(total.className).not.toMatch(/text-(accent|income|expense|destructive)/);
    const levels = screen.getAllByRole("heading").map((h) => h.tagName);
    // Under the "Fatura" of the page: no h1 here, and no level skipped.
    expect(levels[0]).toBe("H2");
    expect(levels).not.toContain("H1");
  });

  it("intent 261214: one apricot action at a time: the payment, then Registrar in the open form (FR6.2)", async () => {
    setup();
    expectOnlyAccent("invoice-pay-open");
    await userEvent.click(screen.getByTestId("invoice-pay-open"));
    expectOnlyAccent("invoice-payment-submit");
  });

  it("intent 261214: the transfer is the apricot action of who only has that one (FR6.2)", () => {
    setup(GUEST);
    expectOnlyAccent("invoice-transfer-open");
  });

  it("records a payment with the month of the invoice and shows the warning past the total (BR5.2)", async () => {
    const actions = setup();
    actions.payAction.mockResolvedValueOnce(
      ok({ recordId: "p2", replayed: false, overCents: 1_234 }),
    );
    await userEvent.click(screen.getByTestId("invoice-pay-open"));
    expect(screen.getByTestId("invoice-no-interest")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Valor do pagamento em reais"), "312,34");
    await userEvent.click(screen.getByTestId("invoice-payment-submit"));
    await waitFor(() =>
      expect(actions.payAction).toHaveBeenCalledWith(
        expect.objectContaining({
          cardId: CARD,
          month: "2026-12",
          amount: "312,34",
          paidOn: TODAY,
        }),
      ),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "O pagamento passa do total em R$ 12,34",
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the form and its text when the record is refused", async () => {
    const actions = setup(GUEST);
    actions.transferAction.mockResolvedValueOnce({
      ok: false,
      message: "A data não pode ser depois de hoje",
    } as never);
    await userEvent.click(screen.getByTestId("invoice-transfer-open"));
    await userEvent.type(screen.getByLabelText("Valor do repasse em reais"), "5000");
    await userEvent.click(screen.getByTestId("invoice-transfer-submit"));
    expect(await screen.findByTestId("invoice-transfer-error")).toHaveTextContent(
      "A data não pode ser depois de hoje",
    );
    expect(screen.getByLabelText("Valor do repasse em reais")).toHaveValue("50,00");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("deletes her own payment and reads the invoice again", async () => {
    const actions = setup();
    await userEvent.click(screen.getByTestId("invoice-payment-delete"));
    await waitFor(() =>
      expect(actions.deletePaymentAction).toHaveBeenCalledWith({ cardId: CARD, paymentId: "p1" }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Pagamento apagado.");
    expect(refresh).toHaveBeenCalled();
  });

  it("shows a deletion that failed without reading again", async () => {
    const actions = setup(GUEST);
    actions.deleteTransferAction.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await userEvent.click(screen.getByTestId("invoice-transfer-delete"));
    expect(await screen.findByTestId("invoice-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("InvoiceRecordForm (NFR3.37; BR5.2, BR6.5)", () => {
  it("sends the same key generated at opening on a retry, and refuses a future date", async () => {
    const submit = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(ok({ recordId: "x", replayed: true, overCents: 0 }));
    const onRecorded = vi.fn();
    const newKey = vi.fn(() => "key-1");
    render(
      <InvoiceRecordForm
        kind="transfer"
        today={TODAY}
        submit={submit}
        onRecorded={onRecorded}
        onCancel={vi.fn()}
        newKey={newKey}
      />,
    );
    const date = screen.getByTestId("invoice-transfer-date");
    expect(date).toHaveAttribute("max", TODAY);
    expect(date).toHaveValue(TODAY);
    await userEvent.click(screen.getByTestId("invoice-transfer-submit"));
    expect(screen.getByTestId("invoice-transfer-error")).toHaveTextContent("Digite um valor");
    await userEvent.type(screen.getByLabelText("Valor do repasse em reais"), "2000");
    // Intent 261215 (FR3.3): the date comes from the calendar ("Outra data"), whole.
    fireEvent.change(date, { target: { value: "2026-12-10" } });
    await userEvent.click(screen.getByTestId("invoice-transfer-submit"));
    expect(screen.getByTestId("invoice-transfer-error")).toHaveTextContent(
      "A data não pode ser depois de hoje",
    );
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(date, { target: { value: "2026-12-08" } });
    await userEvent.click(screen.getByTestId("invoice-transfer-submit"));
    expect(await screen.findByTestId("invoice-transfer-error")).toHaveTextContent(
      "O que você digitou continua aqui.",
    );
    await userEvent.click(screen.getByTestId("invoice-transfer-submit"));
    await waitFor(() => expect(onRecorded).toHaveBeenCalledWith(null));
    expect(
      submit.mock.calls.map(([input]) => (input as { idempotencyKey: string }).idempotencyKey),
    ).toEqual(["key-1", "key-1"]);
    expect(newKey).toHaveBeenCalledTimes(1);
  });

  it("disables [Registrar] while sending and answers the warning past what is left", async () => {
    let finish: (value: unknown) => void = () => {};
    const submit = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    const onRecorded = vi.fn();
    render(
      <InvoiceRecordForm
        kind="transfer"
        today={TODAY}
        submit={submit as never}
        onRecorded={onRecorded}
        onCancel={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText("Valor do repasse em reais"), "2000");
    const button = screen.getByTestId("invoice-transfer-submit");
    await userEvent.click(button);
    expect(button).toBeDisabled();
    expect(within(button).getByText("Registrando…")).toBeInTheDocument();
    finish(ok({ recordId: "x", replayed: false, overCents: 500 }));
    await waitFor(() =>
      // formatBRL writes a no-break space after "R$".
      expect(onRecorded).toHaveBeenCalledWith(
        expect.stringMatching(/^O repasse passa do que falta em R\$\s5,00$/),
      ),
    );
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
