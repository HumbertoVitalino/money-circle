// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { QuickAdd, type QuickAddInput, type QuickAddResult } from "./QuickAdd";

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
  it("opens with the amount in focus, Saída, the first 5 categories and Mais", () => {
    setup(vi.fn());
    expect(screen.getByRole("dialog", { name: "Novo lançamento" })).toBeInTheDocument();
    expect(screen.getByTestId("amount-input")).toHaveFocus();
    expect(screen.getByTestId("kind-expense")).toHaveTextContent("Saída");
    const chips = screen.getAllByRole("button", { pressed: false });
    expect(chips.map((chip) => chip.textContent)).toEqual([
      "Alimentação",
      "Mercado",
      "Transporte",
      "Moradia",
      "Saúde",
    ]);
    expect(screen.getByTestId("category-more")).toHaveTextContent("Mais");
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Hoje · Pessoal");
  });

  it("keeps Registrar disabled with R$ 0,00 and shows Digite um valor (AC2.1.2)", async () => {
    setup(vi.fn());
    expect(screen.getByTestId("record-button")).toBeDisabled();
    expect(screen.getByTestId("amount-hint")).toHaveTextContent("Digite um valor");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    expect(screen.getByTestId("record-button")).toBeDisabled();
    await userEvent.type(screen.getByTestId("amount-input"), "10");
    expect(screen.getByTestId("record-button")).toBeEnabled();
    expect(screen.queryByTestId("amount-hint")).not.toBeInTheDocument();
  });

  it("keeps Registrar disabled without a category", async () => {
    setup(vi.fn());
    await userEvent.type(screen.getByTestId("amount-input"), "10");
    expect(screen.getByTestId("record-button")).toBeDisabled();
  });

  it("shows the maximum above R$ 9.999.999,99", async () => {
    setup(vi.fn());
    await userEvent.type(screen.getByTestId("amount-input"), "10000000");
    expect(screen.getByTestId("amount-hint")).toHaveTextContent("O valor máximo é R$ 9.999.999,99");
  });

  it("records in three actions, shows Salvando… and closes on success", async () => {
    let resolve: (value: QuickAddResult<string>) => void = () => {};
    const record = vi.fn(() => new Promise<QuickAddResult<string>>((r) => (resolve = r)));
    const { onRecorded, onOpenChange } = setup(record);

    await userEvent.type(screen.getByTestId("amount-input"), "50");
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
      expect(onRecorded).toHaveBeenCalledWith("recorded", { kind: "expense", organizerId: "org" }),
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

    await userEvent.type(screen.getByTestId("amount-input"), "50");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    // U4 (BR14.7): the message of a failed send, with "Tentar de novo".
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent(
      "Não foi possível salvar. Seu lançamento continua aqui.",
    );
    expect(screen.getByTestId("quick-add-retry")).toBeInTheDocument();
    expect(screen.getByTestId("amount-input")).toHaveValue("50");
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
    await userEvent.type(screen.getByTestId("amount-input"), "5{Enter}");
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
    await userEvent.type(screen.getByTestId("amount-input"), "5");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent("Código: abc-123");
  });
});

describe("QuickAdd full record of U4 (T4, BR14.1–BR14.3, BR15.1, BR17.1–BR17.5)", () => {
  const INCOME = [{ categoryId: "00000000-0000-4000-8000-0000000000aa", name: "Salário" }];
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
        incomeCategories={INCOME}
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
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("Hoje · Pessoal");
    expect(screen.getByTestId("kind-expense")).toHaveAttribute("aria-checked", "true");
  });

  it("records an income with its categories and tells the kind to the caller (BR14.1)", async () => {
    const { record, onRecorded } = full();
    await userEvent.click(screen.getByTestId("kind-income"));
    expect(screen.getByTestId("kind-income")).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByTestId("category-chip-Mercado")).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId("amount-input"), "4000");
    await userEvent.click(screen.getByTestId("category-chip-Salário"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith({
        organizerId: "org",
        amountCents: 400_000,
        categoryId: INCOME[0]!.categoryId,
        idempotencyKey: KEY,
        kind: "income",
        occurredOn: "2026-11-20",
      }),
    );
    expect(onRecorded).toHaveBeenCalledWith("ok", { kind: "income", organizerId: "org" });
  });

  it("changes the date and the organizer in Hoje · Casa, loading its categories (BR14.2)", async () => {
    const loadOptions = vi.fn(async () => ({
      expense: [{ categoryId: "00000000-0000-4000-8000-0000000000dd", name: "Moradia" }],
      income: INCOME,
    }));
    const { record } = full({ loadOptions });
    await userEvent.click(screen.getByTestId("quick-add-context"));
    await userEvent.selectOptions(screen.getByTestId("record-organizer"), CASA);
    expect(loadOptions).toHaveBeenCalledWith(CASA);
    expect(await screen.findByTestId("category-chip-Moradia")).toBeInTheDocument();
    const date = screen.getByTestId("record-date");
    expect(date).toHaveAttribute("max", "2027-11-20");
    fireEvent.change(date, { target: { value: "2026-11-01" } });
    expect(screen.getByTestId("quick-add-context")).toHaveTextContent("01/11 · Casa");
    await userEvent.type(screen.getByTestId("amount-input"), "10");
    await userEvent.click(screen.getByTestId("category-chip-Moradia"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ organizerId: CASA, occurredOn: "2026-11-01" }),
      ),
    );
  });

  it("U6: in Casa, Mais opções brings Dividida checked; Individual is sent only when chosen (BR20.7, AC5.3.1)", async () => {
    const { record } = full({ organizerId: CASA, organizerName: "Casa" });
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.getByTestId("split-mode-split")).toBeChecked();
    await userEvent.type(screen.getByTestId("amount-input"), "80");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("split-mode-individual"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ organizerId: CASA, splitMode: "individual" }),
      ),
    );
  });

  it("U6: the minimal path in Casa and any record in Pessoal send no split mark (NFR2.5)", async () => {
    const { record } = full({ organizerId: CASA, organizerName: "Casa" });
    await userEvent.type(screen.getByTestId("amount-input"), "80");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() => expect(record).toHaveBeenCalled());
    expect(record.mock.calls[0]![0]).not.toHaveProperty("splitMode");
  });

  it("U6: Pessoal has no Dividida / Individual", async () => {
    full();
    await userEvent.click(screen.getByTestId("more-options"));
    expect(screen.queryByTestId("split-mode")).not.toBeInTheDocument();
  });

  it("counts the description and sends it with Repetir todo mês (BR14.3, BR15.1)", async () => {
    const { record } = full();
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.type(screen.getByTestId("record-description"), "Aluguel");
    expect(screen.getByTestId("record-description-count")).toHaveTextContent("7 de 140 caracteres");
    expect(screen.getByTestId("record-description")).toHaveAttribute("maxLength", "140");
    await userEvent.click(screen.getByTestId("record-recurring"));
    await userEvent.type(screen.getByTestId("amount-input"), "2000");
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
    await userEvent.type(screen.getByTestId("amount-input"), "100");
    await userEvent.selectOptions(screen.getByTestId("installment-count"), "3");
    const preview = screen.getByTestId("installment-preview");
    expect(preview).toHaveAttribute("aria-live", "polite");
    expect(preview).toHaveTextContent("3 parcelas de R$ 33,33 (a última R$ 33,34)");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await waitFor(() =>
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ installments: { cardId: CARD.cardId, count: 3 } }),
      ),
    );
    expect(record.mock.calls[0]![0]).not.toHaveProperty("recurring");
  });

  it("opens the card sheet without a card and comes back with it chosen and the rest typed (BR17.5)", async () => {
    const createCard = vi.fn(async () => ({
      ok: true as const,
      value: { cardId: "00000000-0000-4000-8000-0000000000ee", name: "Inter", closingDay: 20 },
    }));
    const { record } = full({ cards: [], createCard });
    await userEvent.type(screen.getByTestId("amount-input"), "300");
    await userEvent.click(screen.getByTestId("more-options"));
    await userEvent.click(screen.getByTestId("record-installments"));
    expect(await screen.findByTestId("card-dialog")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("card-name-input"), "Inter");
    await userEvent.type(screen.getByTestId("card-closing-day-input"), "20");
    await userEvent.click(screen.getByTestId("card-save"));
    await waitFor(() => expect(screen.queryByTestId("card-dialog")).not.toBeInTheDocument());
    expect(createCard).toHaveBeenCalledWith({ name: "Inter", closingDay: 20 });
    expect(screen.getByTestId("installment-card")).toHaveValue(
      "00000000-0000-4000-8000-0000000000ee",
    );
    expect(screen.getByTestId("amount-input")).toHaveValue("300");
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
    await userEvent.type(screen.getByTestId("amount-input"), "5");
    await userEvent.click(screen.getByTestId("category-chip-Mercado"));
    await userEvent.click(screen.getByTestId("record-button"));
    await userEvent.click(await screen.findByTestId("quick-add-retry"));
    await waitFor(() => expect(onRecorded).toHaveBeenCalled());
    expect(record.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([KEY, KEY]);
  });
});
