// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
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
    await waitFor(() => expect(onRecorded).toHaveBeenCalledWith("recorded"));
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
    expect(await screen.findByTestId("quick-add-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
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
