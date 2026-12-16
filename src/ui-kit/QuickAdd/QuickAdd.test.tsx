// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { comesBefore, expectOnSheet } from "@/testing/sheet-expectations";
import { readLastRecord, rememberLastRecord } from "./device-memory";
import { QuickAdd, type QuickAddInput, type QuickAddResult } from "./QuickAdd";

// Work 261209-usability-quick-wins (FR3.2, FR6.2): each test starts with nothing remembered.
beforeEach(() => window.localStorage.clear());

const CATEGORIES = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Saúde",
  "Lazer",
  "Educação",
  "Contas",
  "Compras",
  "Outras",
].map((name, index) => ({ categoryId: `00000000-0000-4000-8000-00000000000${index}`, name }));

const KEY = "11111111-2222-4333-8444-555555555555";

function setup(record: (input: QuickAddInput) => Promise<QuickAddResult<string>>) {
  const onRecorded = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QuickAdd<string>
      open
      onOpenChange={onOpenChange}
      organizerId="org"
      organizerName="Pessoal"
      categories={CATEGORIES}
      record={record}
      onRecorded={onRecorded}
      newKey={() => KEY}
    />,
  );
  return { onRecorded, onOpenChange };
}

describe("QuickAdd minimal path (F4, BR4.3, BR4.7)", () => {
  it("opens with no field in focus, no Saída/Entrada choice, the first 5 categories and Mais", () => {
    setup(vi.fn());
    // Intent 261206, U1 (AC1.5.1): the quick record is always a gasto.
    expect(screen.getByRole("dialog", { name: "Novo gasto" })).toBeInTheDocument();
    // Intent 261215 (FR2.1, FR2.2): the sheet itself has the focus, so the keyboard stays closed.
    expect(screen.getByRole("dialog", { name: "Novo gasto" })).toHaveFocus();
    expect(screen.getByTestId("amount-input")).not.toHaveFocus();
    expect(screen.queryByTestId("kind-expense")).not.toBeInTheDocument();
    expect(screen.queryByTestId("kind-income")).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Tipo" })).not.toBeInTheDocument();
    const chips = screen.getAllByRole("button", { pressed: false });
    expect(chips.map((chip) => chip.textContent)).toEqual([
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Saúde",
    ]);
    expect(screen.getByTestId("category-more")).toHaveTextContent("Mais");
    // Intent 261215 (FR3.5): without the date of today, only the organizer.
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Pessoal");
    expect(screen.queryByRole("group", { name: "Quando" })).not.toBeInTheDocument();
  });

  it("keeps Registrar disabled with R$ 0,00 and shows Digite um valor (AC2.1.2)", async () => {
    setup(vi.fn());
    expect(screen.getByTestId("record-button")).toBeDisabled();
    expect(screen.getByTestId("amount-hint")).toHaveTextContent("Digite um valor");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    expect(screen.getByTestId("record-button")).toBeDisabled();
    await userEvent.type(screen.getByTestId("amount-input"), "1000");
    expect(screen.getByTestId("record-button")).toBeEnabled();
    expect(screen.getByTestId("amount-hint")).toBeEmptyDOMElement();
  });

  it("keeps Registrar disabled without a category", async () => {
    setup(vi.fn());
    await userEvent.type(screen.getByTestId("amount-input"), "1000");
    expect(screen.getByTestId("record-button")).toBeDisabled();
  });

  it("never goes past R$ 9.999.999,99: further digits are ignored (intent 261215, FR5.3)", async () => {
    setup(vi.fn());
    await userEvent.type(screen.getByTestId("amount-input"), "10000000000");
    expect(screen.getByTestId("amount-input")).toHaveValue("1.000.000,00");
    await userEvent.clear(screen.getByTestId("amount-input"));
    await userEvent.type(screen.getByTestId("amount-input"), "9999999999");
    expect(screen.getByTestId("amount-input")).toHaveValue("9.999.999,99");
    expect(screen.getByTestId("amount-hint")).not.toHaveTextContent("O valor máximo");
  });

  it("records in three actions, shows Salvando… and closes on success", async () => {
    let resolve: (value: QuickAddResult<string>) => void = () => {};
    const record = vi.fn(() => new Promise<QuickAddResult<string>>((r) => (resolve = r)));
    const { onRecorded, onOpenChange } = setup(record);

    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    await userEvent.click(screen.getByTestId("record-button"));

    expect(screen.getByTestId("record-button")).toHaveTextContent("Salvando…");
    expect(screen.getByTestId("record-button")).toBeDisabled();
    expect(record).toHaveBeenCalledWith({
      organizerId: "org",
      amountCents: 5000,
      categoryId: CATEGORIES[0]!.categoryId,
      idempotencyKey: KEY,
    });
    resolve({ ok: true, value: "recorded" });
    await waitFor(() =>
      expect(onRecorded).toHaveBeenCalledWith("recorded", { organizerId: "org", card: null }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps the fields and the same key after a failure (NFR9.1, BR4.6)", async () => {
    const record = vi
      .fn<(input: QuickAddInput) => Promise<QuickAddResult<string>>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        ok: false,
        message: "Escolha uma categoria",
        reason: "category.invalid",
      });
    setup(record);

    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    // U4 (BR14.7): the message of a failed send, with "Tentar de novo".
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent(
      "Não foi possível salvar. Seu lançamento continua aqui.",
    );
    expect(screen.getByTestId("quick-add-retry")).toBeInTheDocument();
    expect(screen.getByTestId("amount-input")).toHaveValue("50,00");
    expect(screen.getByTestId("category-chip-Mercado")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent("Escolha uma categoria");
    expect(record.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([KEY, KEY]);
  });

  it("shows the other categories with Mais and moves between chips with the arrows", async () => {
    setup(vi.fn());
    await userEvent.click(screen.getByTestId("category-more"));
    expect(screen.getByTestId("category-chip-Outras")).toBeInTheDocument();
    expect(screen.queryByTestId("category-more")).not.toBeInTheDocument();
    screen.getByTestId("category-chip-Alimentação").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByTestId("category-chip-Mercado")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByTestId("category-chip-Outras")).toHaveFocus();
  });

  it("goes from the amount to the categories with Enter", async () => {
    setup(vi.fn());
    await userEvent.type(screen.getByTestId("amount-input"), "500{Enter}");
    expect(screen.getByTestId("category-chip-Alimentação")).toHaveFocus();
  });

  it.each([
    [5, false],
    [6, true],
  ])("with %i categories shows Mais only above 5 (BR7.5)", (count, more) => {
    render(
      <QuickAdd<string>
        open
        onOpenChange={vi.fn()}
        organizerId="org"
        organizerName="Pessoal"
        categories={CATEGORIES.slice(0, count)}
        record={vi.fn()}
        onRecorded={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(5);
    expect(screen.queryByTestId("category-more") !== null).toBe(more);
  });

  it("keeps the order of the opening while it stays open, and lists all 100 (F6, NFR10.6)", async () => {
    const many = Array.from({ length: 100 }, (_, i) => ({
      categoryId: `c-${i}`,
      name: `Categoria ${i}`,
    }));
    const props = {
      open: true,
      onOpenChange: vi.fn(),
      organizerId: "org",
      organizerName: "Pessoal",
      record: vi.fn(),
      onRecorded: vi.fn(),
    };
    const { rerender } = render(<QuickAdd<string> {...props} categories={many} />);
    rerender(<QuickAdd<string> {...props} categories={[...many].reverse()} />);
    expect(screen.getByTestId("category-chip-Categoria 0")).toBeInTheDocument();
    expect(screen.queryByTestId("category-chip-Categoria 99")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("category-more"));
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(100);
  });

  it("shows the correlation code of an unexpected server error", async () => {
    setup(async () => ({
      ok: false,
      message: "Algo deu errado. Tente de novo.",
      correlationId: "abc-123",
    }));
    await userEvent.type(screen.getByTestId("amount-input"), "500");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent("Código: abc-123");
  });
});

describe("QuickAdd full record of U4 (T4, BR14.1–BR14.3, BR15.1, BR17.1–BR17.5)", () => {
  const CARD = { cardId: "00000000-0000-4000-8000-0000000000cc", name: "Nubank", closingDay: 5 };
  const CASA = "00000000-0000-4000-8000-0000000000ca";

  function full(
    overrides: Partial<React.ComponentProps<typeof QuickAdd<string>>> = {},
    record = vi.fn<(input: QuickAddInput) => Promise<QuickAddResult<string>>>(async () => ({
      ok: true,
      value: "ok",
    })),
  ) {
    const onRecorded = vi.fn();
    render(
      <QuickAdd<string>
        open
        onOpenChange={vi.fn()}
        organizerId="org"
        organizerName="Pessoal"
        categories={CATEGORIES}
        organizers={[
          { organizerId: "org", name: "Pessoal", kind: "personal", activeMemberCount: 1 },
          { organizerId: CASA, name: "Casa", kind: "shared", activeMemberCount: 2 },
        ]}
        today="2026-11-20"
        cards={[CARD]}
        previewOf={() => "3 parcelas de R$ 33,33 (a última R$ 33,34), de nov/2026 a jan/2027"}
        record={record}
        onRecorded={onRecorded}
        newKey={() => KEY}
        {...overrides}
      />,
    );
    return { record, onRecorded };
  }

  it("keeps Mais opções collapsed, so the minimal path stays three actions (NFR2.4)", () => {
    full();
    expect(screen.getByTestId("more-options")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("record-description")).not.toBeInTheDocument();
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Pessoal");
    expect(screen.queryByTestId("kind-income")).not.toBeInTheDocument();
  });

  it("shows the Quando line without a tap, starting today with Hoje marked (intent 261215, FR3.1, FR3.2)", () => {
    full();
    const when = screen.getByRole("group", { name: "Quando" });
    expect(when).toBeVisible();
    expect(screen.getByTestId("record-date")).toHaveValue("2026-11-20");
    expect(screen.getByTestId("record-date")).toHaveAttribute("max", "2027-11-20");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("sex., 20 de nov.");
  });

  it("Ontem records the day before (intent 261215, FR3.2)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
    expect(screen.getByRole("button", { name: "Ontem" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.type(screen.getByTestId("amount-input"), "1250");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ amountCents: 1250, occurredOn: "2026-11-19" }),
      ),
    );
  });

  it("opens with the sheet in focus, and a tap on the amount takes the digits (intent 261215, FR2.1, FR2.3)", async () => {
    full();
    expect(screen.getByRole("dialog", { name: "Novo gasto" })).toHaveFocus();
    expect(document.activeElement?.matches("input, select, textarea")).toBe(false);
    const amount = screen.getByTestId("amount-input");
    expect(amount).toHaveAttribute("inputmode", "numeric");
    await userEvent.click(amount);
    expect(amount).toHaveFocus();
  });

  it("gives the organizer its own control, apart from the date (intent 261215, FR3.5)", async () => {
    const loadOptions = vi.fn(async () => ({ expense: CATEGORIES }));
    const { unmount } = render(
      <QuickAdd<string>
        open
        onOpenChange={vi.fn()}
        organizerId="org"
        organizerName="Pessoal"
        categories={CATEGORIES}
        today="2026-11-20"
        record={vi.fn()}
        onRecorded={vi.fn()}
      />,
    );
    // With one organizer it is plain text, not a button.
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent(/^Pessoal$/);
    expect(screen.queryByRole("button", { name: /Organizador/ })).not.toBeInTheDocument();
    unmount();
    full({ loadOptions });
    const organizer = screen.getByRole("button", { name: "Organizador: Pessoal" });
    expect(organizer).toHaveTextContent(/^Pessoal$/);
    await userEvent.click(organizer);
    expect(organizer).toHaveAttribute("aria-expanded", "true");
    // The panel has only the organizer; the date stays on its own line, outside it.
    const panel = document.getElementById("quick-add-context-panel");
    expect(panel).toContainElement(screen.getByTestId("record-organizer"));
    expect(panel).not.toContainElement(screen.getByTestId("record-date"));
  });

  it("records only a gasto: the request never carries a kind (intent 261206 U1, AC1.5.1)", async () => {
    const { record, onRecorded } = full();
    await userEvent.type(screen.getByTestId("amount-input"), "400000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith({
        organizerId: "org",
        amountCents: 400_000,
        categoryId: CATEGORIES[1]!.categoryId,
        idempotencyKey: KEY,
        occurredOn: "2026-11-20",
      }),
    );
    expect(record.mock.calls[0]![0]).not.toHaveProperty("kind");
    expect(onRecorded).toHaveBeenCalledWith("ok", { organizerId: "org", card: null });
  });

  it("changes the organizer in its control and the date in Quando, loading its categories (BR14.2; intent 261215, FR3.3, FR3.5)", async () => {
    const loadOptions = vi.fn(async () => ({
      expense: [{ categoryId: "00000000-0000-4000-8000-0000000000dd", name: "Moradia" }],
    }));
    const { record } = full({ loadOptions });
    await userEvent.click(screen.getByTestId("quick-add-context"));
    await userEvent.selectOptions(screen.getByTestId("record-organizer"), CASA);
    expect(loadOptions).toHaveBeenCalledWith(CASA);
    expect(await screen.findByTestId("category-chip-Moradia")).toBeInTheDocument();
    const date = screen.getByTestId("record-date");
    expect(date).toHaveAttribute("max", "2027-11-20");
    fireEvent.change(date, { target: { value: "2026-11-01" } });
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent(/^Casa$/);
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("dom., 1 de nov.");
    await userEvent.type(screen.getByTestId("amount-input"), "1000");
    await userEvent.click(screen.getByTestId("category-chip-Moradia"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ organizerId: CASA, occurredOn: "2026-11-01" }),
      ),
    );
  });

  it("in 'Valor da parcela', R$ 100,00 in 3 installments sends the total 30000 (intent 261209, FR4.1, FR4.2, FR4.4)", async () => {
    const previewOf = vi.fn(() => "3 parcelas de R$ 100,00, de nov/2026 a jan/2027");
    const { record } = full({ previewOf });
    expect(screen.getByRole("textbox", { name: "Valor em reais" })).toHaveAttribute("id", "amount");
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    // Intent 261206, U5 (R-03): the card is chosen, the chip starts at "Sem cartão".
    await userEvent.selectOptions(screen.getByTestId("record-card"), CARD.cardId);
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "3");
    // "Valor total" comes checked, as today.
    expect(screen.getByTestId("installment-amount-mode-total")).toBeChecked();
    expect(screen.getByRole("group", { name: "O valor digitado é" })).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Valor da parcela"));
    expect(screen.getByTestId("installment-amount-mode-installment")).toBeChecked();
    expect(screen.getByRole("textbox", { name: "Valor da parcela em reais" })).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "10000");
    expect(screen.getByTestId("installment-total")).toHaveTextContent("Total: R$ 300,00");
    expect(previewOf).toHaveBeenLastCalledWith(
      expect.objectContaining({ totalAmountCents: 30_000, installmentCount: 3 }),
    );
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          amountCents: 30_000,
          installments: { cardId: CARD.cardId, count: 3 },
        }),
      ),
    );
  });

  it("in 'Valor da parcela', says the total is over the maximum and does not record (FR4.3)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "2");
    await userEvent.click(screen.getByTestId("installment-amount-mode-installment"));
    await userEvent.type(screen.getByTestId("amount-input"), "500000000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    expect(screen.getByTestId("amount-hint")).toHaveTextContent(
      "O total das parcelas passa do valor máximo de R$ 9.999.999,99",
    );
    expect(screen.getByTestId("amount-input")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByTestId("record-button")).toBeDisabled();
    expect(record).not.toHaveBeenCalled();
  });

  it("goes back to the total when 'Parcelar no cartão' is turned off (FR4.1)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    await userEvent.click(screen.getByTestId("installment-amount-mode-installment"));
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(screen.getByRole("textbox", { name: "Valor em reais" })).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "10000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 10_000 })),
    );
    expect(record.mock.calls[0]![0]).not.toHaveProperty("installments");
  });

  it("starts with defaultDate and sends it, while today still sets the latest date (intent 261209, FR3.5)", async () => {
    const { record } = full({ defaultDate: "2026-12-20" });
    // Intent 261215 (FR3.1): on view without a tap, written out, with no shortcut marked.
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("dom., 20 de dez.");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("record-date")).toHaveValue("2026-12-20");
    expect(screen.getByTestId("record-date")).toHaveAttribute("max", "2027-11-20");
    // A cleared date goes back to the default of the month shown, not to today.
    fireEvent.change(screen.getByTestId("record-date"), { target: { value: "" } });
    expect(screen.getByTestId("record-date")).toHaveValue("2026-12-20");
    await userEvent.type(screen.getByTestId("amount-input"), "1200");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(expect.objectContaining({ occurredOn: "2026-12-20" })),
    );
  });

  it("ignores defaultDate without today, sending no date (FR3.5)", async () => {
    const { record } = full({ today: undefined, defaultDate: "2026-12-20" });
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Pessoal");
    expect(screen.queryByTestId("record-date")).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "1200");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    expect(record.mock.calls[0]![0]).not.toHaveProperty("occurredOn");
  });

  // Intent 261206, U3: "De quem é" in place of "Dividida / Individual" (BR1.1, BR1.4, BR9.1).
  const ANA = "00000000-0000-4000-8000-0000000000a1";
  const RAFA = "00000000-0000-4000-8000-0000000000a2";
  const PEOPLE = {
    viewerMembershipId: ANA,
    activeMembers: [
      { membershipId: ANA, name: "Ana" },
      { membershipId: RAFA, name: "Rafa" },
    ],
  };

  it("U3: in Casa, Mais opções brings Dividida checked; Só de Rafa is sent only when chosen, with the sentence (BR1.1, BR9.1, AC2.1.1)", async () => {
    const { record } = full({ organizerId: CASA, organizerName: "Casa", people: PEOPLE });
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getByRole("radiogroup", { name: "De quem é" })).toBeInTheDocument();
    expect(screen.getByTestId("ownership-split")).toBeChecked();
    expect(screen.getByLabelText("Só minha")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "8000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId(`ownership-member-${RAFA}`));
    expect(screen.getByTestId("ownership-sentence")).toHaveTextContent("Rafa precisa confirmar");
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          organizerId: CASA,
          ownership: { ownership: "member", ownerMembershipId: RAFA },
        }),
      ),
    );
  });

  it("U3: the minimal path in Casa and any record in Pessoal send no ownership (NFR2.5)", async () => {
    const { record } = full({ organizerId: CASA, organizerName: "Casa", people: PEOPLE });
    await userEvent.type(screen.getByTestId("amount-input"), "8000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    expect(record.mock.calls[0]![0]).not.toHaveProperty("ownership");
  });

  it("U3: the people of the organizer chosen in its control come with its categories (BR1.4)", async () => {
    const loadOptions = vi.fn(async () => ({
      expense: [{ categoryId: "00000000-0000-4000-8000-0000000000dd", name: "Moradia" }],
      people: PEOPLE,
    }));
    full({ loadOptions });
    await userEvent.click(screen.getByTestId("quick-add-context"));
    await userEvent.selectOptions(screen.getByTestId("record-organizer"), CASA);
    await screen.findByTestId("category-chip-Moradia");
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getByTestId(`ownership-member-${RAFA}`)).toBeInTheDocument();
  });

  it("U3: Pessoal has no De quem é (BR1.2)", async () => {
    full();
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.queryByTestId("ownership")).not.toBeInTheDocument();
  });

  it("counts the description and sends it with Repetir todo mês (BR14.3, BR15.1)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.type(screen.getByTestId("record-description"), "Aluguel");
    expect(screen.getByTestId("record-description-count")).toHaveTextContent("7 de 140 caracteres");
    expect(screen.getByTestId("record-description")).toHaveAttribute("maxLength", "140");
    await userEvent.click(screen.getByTestId("record-recurring"));
    await userEvent.type(screen.getByTestId("amount-input"), "200000");
    await userEvent.click(screen.getByTestId("category-chip-Moradia"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ description: "Aluguel", recurring: true }),
      ),
    );
  });

  it("shows the preview as a live region and sends the card and the count; never with Repetir (BR17.4)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-recurring"));
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(screen.getByTestId("record-recurring")).not.toBeChecked();
    await userEvent.type(screen.getByTestId("amount-input"), "10000");
    // Intent 261206, U5 (R-03): the chip starts at "Sem cartão", also for installments; work
    // 261209-usability-quick-wins (FR5.2): the category is asked for before the card.
    expect(screen.getByTestId("record-card")).toHaveValue("");
    expect(screen.getByTestId("amount-hint")).toHaveTextContent("Escolha uma categoria");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    expect(screen.getByTestId("amount-hint")).toHaveTextContent("Escolha o cartão das parcelas");
    expect(screen.getByTestId("record-button")).toBeDisabled();
    await userEvent.selectOptions(screen.getByTestId("record-card"), CARD.cardId);
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "3");
    const preview = screen.getByTestId("installment-preview");
    expect(preview).toHaveAttribute("aria-live", "polite");
    expect(preview).toHaveTextContent("3 parcelas de R$ 33,33 (a última R$ 33,34)");
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ installments: { cardId: CARD.cardId, count: 3 } }),
      ),
    );
    expect(record.mock.calls[0]![0]).not.toHaveProperty("recurring");
  });

  it("opens without a card and sends no card on a purchase without one (intent 261206, U5: R-03)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getByTestId("record-card")).toHaveValue("");
    expect(screen.getByTestId("record-invoice-preview")).toHaveTextContent("");
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    const sent = record.mock.calls[0]![0];
    expect(sent).not.toHaveProperty("cardId");
    expect(sent).not.toHaveProperty("installments");
  });

  it("sends the card of a purchase without installments and previews its invoice (F7, BR3.3)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.selectOptions(screen.getByTestId("record-card"), CARD.cardId);
    // Today is 2026-11-20 and the card closes on the 5th: the purchase goes to December.
    expect(screen.getByTestId("record-invoice-preview")).toHaveTextContent(
      "Entra na fatura de dezembro",
    );
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(expect.objectContaining({ cardId: CARD.cardId })),
    );
  });

  it("keeps the chip at Sem cartão and disabled on a recurring expense, forgetting the card (BR3.1)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.selectOptions(screen.getByTestId("record-card"), CARD.cardId);
    await userEvent.click(screen.getByTestId("record-recurring"));
    expect(screen.getByTestId("record-card")).toHaveValue("");
    expect(screen.getByTestId("record-card")).toBeDisabled();
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    expect(record.mock.calls[0]![0]).not.toHaveProperty("cardId");
  });

  it("opens the card sheet without a card and comes back with it chosen and the rest typed (BR17.5)", async () => {
    const createCard = vi.fn(async () => ({
      ok: true as const,
      value: { cardId: "00000000-0000-4000-8000-0000000000ee", name: "Inter", closingDay: 20 },
    }));
    const { record } = full({ cards: [], createCard });
    await userEvent.type(screen.getByTestId("amount-input"), "30000");
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(await screen.findByTestId("card-dialog")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("card-name-input"), "Inter");
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "20");
    await userEvent.click(screen.getByTestId("card-save"));
    await waitFor(() => expect(screen.queryByTestId("card-dialog")).not.toBeInTheDocument());
    expect(createCard).toHaveBeenCalledWith({ name: "Inter", closingDay: 20 });
    expect(screen.getByTestId("record-card")).toHaveValue("00000000-0000-4000-8000-0000000000ee");
    expect(screen.getByTestId("amount-input")).toHaveValue("300,00");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          installments: { cardId: "00000000-0000-4000-8000-0000000000ee", count: 2 },
        }),
      ),
    );
  });

  it("retries with Tentar de novo and the same key after a network failure (BR14.7)", async () => {
    const record = vi
      .fn<(input: QuickAddInput) => Promise<QuickAddResult<string>>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true, value: "ok" });
    const { onRecorded } = full({}, record);
    await userEvent.type(screen.getByTestId("amount-input"), "500");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await userEvent.click(await screen.findByTestId("quick-add-retry"));
    await waitFor(() => expect(onRecorded).toHaveBeenCalled());
    expect(record.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([KEY, KEY]);
  });
});

// Work 261209-usability-quick-wins.
describe("QuickAdd quick wins (FR1, FR5, FR6)", () => {
  const NUBANK = { cardId: "00000000-0000-4000-8000-0000000000cc", name: "Nubank", closingDay: 5 };
  const INTER = { cardId: "00000000-0000-4000-8000-0000000000ee", name: "Inter", closingDay: 20 };

  function quick(
    overrides: Partial<React.ComponentProps<typeof QuickAdd<string>>> = {},
    record = vi.fn<(input: QuickAddInput) => Promise<QuickAddResult<string>>>(async () => ({
      ok: true,
      value: "ok",
    })),
  ) {
    const onRecorded = vi.fn();
    render(
      <QuickAdd<string>
        open
        onOpenChange={vi.fn()}
        organizerId="org"
        organizerName="Pessoal"
        categories={CATEGORIES}
        today="2026-12-09"
        cards={[NUBANK, INTER]}
        record={record}
        onRecorded={onRecorded}
        newKey={() => KEY}
        {...overrides}
      />,
    );
    return { record, onRecorded };
  }

  it("FR5: says Digite um valor, then Escolha uma categoria, and clears it when nothing is missing", async () => {
    quick();
    const hint = screen.getByTestId("amount-hint");
    const button = screen.getByTestId("record-button");
    // FR5.3: announced and tied to "Registrar".
    expect(hint).toHaveAttribute("aria-live", "polite");
    expect(button).toHaveAttribute("aria-describedby", "amount-hint");
    expect(hint).toHaveTextContent("Digite um valor");
    // FR5.1: no category comes checked.
    expect(
      within(screen.getByRole("group", { name: "Categoria" })).queryAllByRole("button", {
        pressed: true,
      }),
    ).toHaveLength(0);
    await userEvent.type(screen.getByTestId("amount-input"), "45,90");
    expect(hint).toHaveTextContent("Escolha uma categoria");
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByTestId("category-chip-Alimentação"));
    expect(hint).toBeEmptyDOMElement();
    expect(button).toBeEnabled();
  });

  it("FR6.1: shows the card chip on the line of the organizer, named Cartão, without Mais opções", () => {
    quick();
    const chip = screen.getByRole("combobox", { name: "Cartão" });
    expect(chip).toHaveAttribute("data-testid", "record-card");
    expect(chip).toHaveValue("");
    expect(chip.parentElement).toContainElement(screen.getByTestId("quick-add-context"));
    expect(screen.getByTestId("more-options")).toHaveAttribute("aria-expanded", "false");
    expect(
      Array.from((chip as HTMLSelectElement).options).map((option) => option.textContent),
    ).toEqual(["Sem cartão", "Nubank", "Inter"]);
  });

  it("FR6.2: starts at the card remembered on this device", () => {
    rememberLastRecord({ organizerId: "org", cardId: NUBANK.cardId });
    quick();
    expect(screen.getByTestId("record-card")).toHaveValue(NUBANK.cardId);
    expect(screen.getByTestId("record-invoice-preview")).toHaveTextContent(
      "Entra na fatura de janeiro",
    );
  });

  it("FR6.2: starts at Sem cartão when the remembered card is no longer active (archived)", () => {
    rememberLastRecord({ organizerId: "org", cardId: "00000000-0000-4000-8000-0000000000ff" });
    quick();
    expect(screen.getByTestId("record-card")).toHaveValue("");
  });

  it("FR6.3: shows no chip without cards", () => {
    quick({ cards: [] });
    expect(screen.queryByTestId("record-card")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Cartão" })).not.toBeInTheDocument();
  });

  it("FR6.4: Parcelar no cartão uses the card of the chip, and FR1.1 tells it to onRecorded", async () => {
    const { record, onRecorded } = quick();
    await userEvent.selectOptions(screen.getByTestId("record-card"), NUBANK.cardId);
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getAllByTestId("record-card")).toHaveLength(1);
    await userEvent.click(screen.getByTestId("record-installments"));
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "3");
    await userEvent.type(screen.getByTestId("amount-input"), "60000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    expect(screen.getByTestId("amount-hint")).toBeEmptyDOMElement();
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          amountCents: 60_000,
          installments: { cardId: NUBANK.cardId, count: 3 },
        }),
      ),
    );
    // The Nubank closes on the 5th: on 09/12/2026 the first installment is in January 2027.
    expect(onRecorded).toHaveBeenCalledWith("ok", {
      organizerId: "org",
      card: { cardId: NUBANK.cardId, invoiceMonth: "2027-01", installmentCount: 3 },
    });
    // FR3.2, FR6.2: the organizer and the card of this record are remembered.
    expect(readLastRecord()).toEqual({ organizerId: "org", cardId: NUBANK.cardId });
  });

  it("FR1.1: tells the invoice month of a purchase without installments", async () => {
    const { onRecorded } = quick();
    await userEvent.selectOptions(screen.getByTestId("record-card"), INTER.cardId);
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    // The Inter closes on the 20th: on 09/12/2026 the purchase is in December.
    await waitFor(() =>
      expect(onRecorded).toHaveBeenCalledWith("ok", {
        organizerId: "org",
        card: { cardId: INTER.cardId, invoiceMonth: "2026-12", installmentCount: null },
      }),
    );
  });

  it("FR6.2: remembers Sem cartão after a record without a card", async () => {
    rememberLastRecord({ organizerId: "org", cardId: NUBANK.cardId });
    const { onRecorded } = quick();
    await userEvent.selectOptions(screen.getByTestId("record-card"), "");
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(onRecorded).toHaveBeenCalledWith("ok", { organizerId: "org", card: null }),
    );
    expect(readLastRecord()).toEqual({ organizerId: "org", cardId: null });
  });

  it("does not remember anything when the record fails", async () => {
    const record = vi.fn(async () => ({ ok: false as const, message: "Escolha um cartão" }));
    quick({}, record);
    await userEvent.selectOptions(screen.getByTestId("record-card"), NUBANK.cardId);
    await userEvent.type(screen.getByTestId("amount-input"), "5000");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent("Escolha um cartão");
    expect(readLastRecord()).toEqual({ organizerId: null, cardId: null });
  });
});

// Intent 261214, U4 (FR6.5, FR9.1; mockups.md "Registro rápido"): the common Sheet, with the
// same fields on view, the pills of the categories and "Registrar" at its foot.
describe("QuickAdd on the common Sheet (FR6.5)", () => {
  const props = {
    onOpenChange: vi.fn(),
    organizerId: "org",
    organizerName: "Pessoal",
    categories: CATEGORIES,
    onRecorded: vi.fn(),
    today: "2026-11-20",
  };

  it("is the sheet named Novo gasto, on level 0, with Registrar in apricot at its foot", () => {
    setup(vi.fn());
    const dialog = expectOnSheet({
      name: "Novo gasto",
      testId: "quick-add",
      level: 0,
      action: "record-button",
    });
    expect(screen.getByTestId("quick-add-body")).toContainElement(
      screen.getByTestId("amount-input"),
    );
    expect(dialog).toContainElement(screen.getByTestId("amount-hint"));
    expect(screen.getByTestId("record-button")).toHaveClass("w-full");
  });

  it("shows the categories as pills with their icon, the chosen one in apricot", async () => {
    setup(vi.fn());
    const chip = screen.getByTestId("category-chip-Mercado");
    expect(chip).toHaveClass("rounded-full", "bg-muted");
    expect(chip.querySelector("svg")).not.toBeNull();
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(chip).toHaveClass("bg-accent", "text-accent-foreground");
    expect(screen.getByTestId("category-chip-Saúde")).not.toHaveClass("bg-accent");
  });

  it("keeps the date and the organizer on view, and Mais opções as a text link", () => {
    render(<QuickAdd<string> open {...props} record={vi.fn()} newKey={() => KEY} />);
    // Intent 261215 (FR3.1, FR3.5): the date on its own line, the organizer apart from it.
    expect(screen.getByRole("group", { name: "Quando" })).toBeVisible();
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Pessoal");
    // The marked date shortcut is never apricot: that is only for Registrar.
    expect(screen.getByRole("button", { name: "Hoje" })).not.toHaveClass("bg-accent");
    const more = screen.getByTestId("more-options");
    expect(more).toHaveClass("text-accent-ink");
    expect(more).not.toHaveClass("bg-accent");
  });

  it("puts a failure right above Registrar, at the foot, and keeps what was typed", async () => {
    setup(vi.fn(async () => ({ ok: false as const, message: "Falhou.", correlationId: "c1" })));
    await userEvent.type(screen.getByTestId("amount-input"), "12,50");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    const error = await screen.findByTestId("quick-add-error");
    expect(error).toHaveTextContent("Falhou. Código: c1");
    expect(screen.getByTestId("quick-add-footer")).toContainElement(error);
    expect(comesBefore(error, screen.getByTestId("record-button"))).toBe(true);
    expect(screen.getByTestId("amount-input")).toHaveValue("12,50");
  });

  it("opens the card sheet one level above it", async () => {
    render(
      <QuickAdd<string>
        open
        {...props}
        record={vi.fn()}
        newKey={() => KEY}
        cards={[]}
        createCard={vi.fn(async () => ({ ok: false as const, message: "x" }))}
      />,
    );
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    const card = await screen.findByTestId("card-dialog");
    expect(card).toHaveAttribute("data-stack-level", "1");
    expect(screen.getByTestId("quick-add")).toHaveAttribute("data-stack-level", "0");
    expect(screen.getByTestId("card-name-input")).toHaveFocus();
  });

  it("starts afresh at each opening, with a new idempotency key", async () => {
    const newKey = vi.fn(() => KEY);
    const record = vi.fn(async () => ({ ok: false as const, message: "Falhou." }));
    const { rerender } = render(
      <QuickAdd<string> open={false} {...props} record={record} newKey={newKey} />,
    );
    expect(screen.queryByTestId("quick-add")).not.toBeInTheDocument();
    expect(newKey).not.toHaveBeenCalled();
    rerender(<QuickAdd<string> open {...props} record={record} newKey={newKey} />);
    await userEvent.type(screen.getByTestId("amount-input"), "1000");
    expect(newKey).toHaveBeenCalledTimes(1);
    rerender(<QuickAdd<string> open={false} {...props} record={record} newKey={newKey} />);
    rerender(<QuickAdd<string> open {...props} record={record} newKey={newKey} />);
    expect(await screen.findByTestId("amount-input")).toHaveValue("");
    expect(newKey).toHaveBeenCalledTimes(2);
  });
});
