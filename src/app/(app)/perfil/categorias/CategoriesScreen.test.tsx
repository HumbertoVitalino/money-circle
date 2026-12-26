// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CategoryItem } from "@/categories/application/manage-categories";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent, expectOnSheet } from "@/testing/sheet-expectations";
import type { ActionResult } from "../../app-handlers";
import { CategoriesScreen, type CategoriesScreenProps } from "./CategoriesScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

function category(name: string, overrides: Partial<CategoryItem> = {}): CategoryItem {
  return {
    categoryId: `${overrides.kind ?? "expense"}-${name}`,
    name,
    kind: "expense",
    archived: false,
    fixed: false,
    ...overrides,
  };
}

const CATEGORIES = [
  category("Alimentação"),
  category("Lazer", { archived: true }),
  category("Outras", { fixed: true }),
];

const ok = (value: CategoryItem): ActionResult<CategoryItem> => ({ ok: true, value });

function setup(overrides: Partial<CategoriesScreenProps> = {}) {
  const props: CategoriesScreenProps = {
    organizerId: ORGANIZER,
    organizerName: "Pessoal",
    categories: CATEGORIES,
    createAction: vi.fn(async ({ name }) => ok(category(name))),
    renameAction: vi.fn(async ({ name, categoryId }) => ok(category(name, { categoryId }))),
    archiveAction: vi.fn(async () => ok(category("Alimentação", { archived: true }))),
    restoreAction: vi.fn(async () => ok(category("Lazer"))),
    ...overrides,
  };
  render(<CategoriesScreen {...props} />);
  return { props, user: userEvent.setup() };
}

const actionsOf = (name: string) => screen.queryByRole("button", { name: `Ações de ${name}` });
const section = (kind: "expense") => within(screen.getByTestId(`categories-section-${kind}`));

describe("CategoriesScreen (T10)", () => {
  it("shows only Despesas, no actions on Outras and the archived ones collapsed (F1; intent 261206 U1)", async () => {
    const { user } = setup();
    expect(screen.getByRole("heading", { name: "Despesas" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Receitas" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("categories-section-income")).not.toBeInTheDocument();
    expect(actionsOf("Alimentação")).toBeInTheDocument();
    expect(actionsOf("Outras")).not.toBeInTheDocument();
    expect(screen.queryByText("Lazer")).not.toBeInTheDocument();

    const archived = screen.getByTestId("categories-archived-expense");
    expect(archived).toHaveTextContent("Arquivadas (1)");
    expect(archived).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("categories-archived-income")).not.toBeInTheDocument();
    await user.click(archived);
    expect(archived).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Restaurar Lazer" })).toBeInTheDocument();
  });

  // Intent 261214, U4 (FR6.1, FR6.2).
  it("has its title, the way back named by the organizer, and Nova categoria as the only apricot action", () => {
    setup();
    expectScreenTitle("Categorias");
    const back = screen.getByTestId("back-link");
    expect(back).toHaveTextContent("Pessoal");
    expect(back).toHaveAccessibleName("Voltar para Pessoal");
    expect(back).toHaveAttribute("href", "/inicio");
    expectOnlyAccent("new-category-button");
    // The drawing of the category in its square, decorative: the name is written beside it.
    const row = screen.getByTestId("category-row-expense-Alimentação");
    expect(row.querySelector('[data-icon="food"]')?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(actionsOf("Alimentação")?.querySelector('[data-icon="options"]')).not.toBeNull();
  });

  it("creates an expense category with no type to choose, disabled while sending, and returns the focus", async () => {
    let resolve: (value: ActionResult<CategoryItem>) => void = () => {};
    const createAction = vi.fn(() => new Promise<ActionResult<CategoryItem>>((r) => (resolve = r)));
    const { user } = setup({ createAction });
    await user.click(screen.getByTestId("new-category-button"));
    expect(screen.getByRole("dialog", { name: "Nova categoria" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Receita")).not.toBeInTheDocument();
    expect(screen.queryByTestId("category-kind-income")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Nome"), "Aluguéis");
    await user.click(screen.getByTestId("category-save"));

    expect(screen.getByTestId("category-save")).toBeDisabled();
    expect(screen.getByTestId("category-save")).toHaveTextContent("Salvando…");
    expect(createAction).toHaveBeenCalledWith({
      organizerId: ORGANIZER,
      kind: "expense",
      name: "Aluguéis",
    });
    resolve(ok(category("Aluguéis")));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(section("expense").getByText("Aluguéis")).toBeInTheDocument();
    expect(screen.getByTestId("toast")).toHaveTextContent("Categoria criada.");
    expect(screen.getByTestId("new-category-button")).toHaveFocus();
  });

  // Intent 261214, U4 (FR6.5): the name dialog is the common Sheet, new or renaming.
  it("asks the name on the common Sheet, level 0, with Salvar in apricot at its foot", async () => {
    const { user, props } = setup();
    const sheet = { testId: "category-dialog", level: 0, action: "category-save" } as const;
    await user.click(screen.getByTestId("new-category-button"));
    expectOnSheet({ ...sheet, name: "Nova categoria" });
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("new-category-button")).toHaveFocus();

    await user.click(actionsOf("Alimentação")!);
    await user.click(screen.getByRole("menuitem", { name: "Renomear" }));
    expectOnSheet({ ...sheet, name: "Renomear categoria" });
    await user.click(screen.getByTestId("category-dialog-close"));
    expect(actionsOf("Alimentação")).toHaveFocus();
    expect(props.createAction).not.toHaveBeenCalled();
    expect(props.renameAction).not.toHaveBeenCalled();
  });

  it("validates on leaving the field and ties the error to it (BR6.1)", async () => {
    const { user, props } = setup();
    await user.click(screen.getByTestId("new-category-button"));
    const name = screen.getByLabelText("Nome");
    expect(name).toHaveFocus();
    await user.tab();
    expect(name).toHaveAccessibleDescription("Informe um nome");
    expect(name).toHaveAttribute("aria-invalid", "true");

    await user.type(name, "a".repeat(41));
    await user.click(screen.getByTestId("category-save"));
    expect(name).toHaveAccessibleDescription("Use até 40 caracteres");
    expect(props.createAction).not.toHaveBeenCalled();
  });

  it("keeps what was typed after a refusal and after a network failure (NFR9.7)", async () => {
    const createAction = vi
      .fn<CategoriesScreenProps["createAction"]>()
      .mockResolvedValueOnce({
        ok: false,
        kind: "conflict",
        reason: "category.duplicate",
        message: "Essa categoria já existe",
      })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        ok: false,
        kind: "unexpected",
        message: "Algo deu errado. Tente de novo.",
        correlationId: "abc-123",
      });
    const { user } = setup({ createAction });
    await user.click(screen.getByTestId("new-category-button"));
    const name = screen.getByLabelText("Nome");
    await user.type(name, "Pet");

    for (const message of [
      "Essa categoria já existe",
      "Algo deu errado. Tente de novo.",
      "Algo deu errado. Tente de novo. Código: abc-123",
    ]) {
      await user.click(screen.getByTestId("category-save"));
      await waitFor(() => expect(name).toHaveAccessibleDescription(message));
      expect(name).toHaveValue("Pet");
    }
    await user.click(screen.getByTestId("category-cancel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("new-category-button")).toHaveFocus();
  });

  it("renames from the actions menu with the keyboard and gives the focus back", async () => {
    const { user, props } = setup();
    actionsOf("Alimentação")!.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("menuitem", { name: "Renomear" }));
    const name = screen.getByLabelText("Nome");
    expect(name).toHaveValue("Alimentação");
    expect(screen.queryByLabelText("Receita")).not.toBeInTheDocument();
    await user.clear(name);
    await user.type(name, "Comida{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(props.renameAction).toHaveBeenCalledWith({
      organizerId: ORGANIZER,
      categoryId: "expense-Alimentação",
      name: "Comida",
    });
    expect(actionsOf("Comida")).toHaveFocus();
    expect(screen.getByTestId("toast")).toHaveTextContent("Categoria renomeada.");
  });

  it("archives into the collapsed section and restores to the former position (F4, F5)", async () => {
    const { user, props } = setup();
    await user.click(actionsOf("Alimentação")!);
    await user.click(screen.getByRole("menuitem", { name: "Arquivar" }));

    const archived = screen.getByTestId("categories-archived-expense");
    await waitFor(() => expect(archived).toHaveTextContent("Arquivadas (2)"));
    expect(archived).toHaveFocus();
    expect(actionsOf("Alimentação")).not.toBeInTheDocument();
    expect(screen.getByTestId("toast")).toHaveTextContent("Categoria arquivada.");
    expect(props.archiveAction).toHaveBeenCalledWith({
      organizerId: ORGANIZER,
      categoryId: "expense-Alimentação",
    });

    await user.click(archived);
    await user.click(screen.getByRole("button", { name: "Restaurar Lazer" }));
    await waitFor(() => expect(actionsOf("Lazer")).toHaveFocus());
    const rows = section("expense").getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toContain("Lazer");
    expect(rows.findIndex((row) => row.textContent === "Lazer")).toBeLessThan(
      rows.findIndex((row) => row.textContent === "Outras"),
    );
  });

  it("shows a failure of archive or restore without changing the list", async () => {
    const archiveAction = vi
      .fn<CategoriesScreenProps["archiveAction"]>()
      .mockResolvedValueOnce({ ok: false, kind: "not_found", message: "Não encontrado." })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user } = setup({ archiveAction });
    for (const message of ["Não encontrado.", "Algo deu errado. Tente de novo."]) {
      await user.click(actionsOf("Alimentação")!);
      await user.click(screen.getByRole("menuitem", { name: "Arquivar" }));
      await waitFor(() =>
        expect(screen.getByTestId("categories-error")).toHaveTextContent(message),
      );
      expect(actionsOf("Alimentação")).toBeInTheDocument();
    }
  });

  it("shows all of 100 categories of a kind (NFR10.6)", () => {
    const many = Array.from({ length: 100 }, (_, i) => category(`Categoria ${i + 1}`));
    setup({ categories: many });
    expect(section("expense").getAllByRole("listitem")).toHaveLength(100);
    expect(actionsOf("Categoria 100")).toBeInTheDocument();
  });
});
