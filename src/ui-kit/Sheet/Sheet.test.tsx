// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import { SHEET_LAYER_OFFSETS, Sheet, type SheetStackLevel, sheetStackLevel } from "./Sheet";

// Intent 261214, U3 (FR6.5, FR9.1, NFR7; interaction-spec.md "Sheet"): the one sheet of the app.

/** A screen with the button that opens the sheet, as the screens of U4 will use it. */
function Harness({
  withField = true,
  footer = true,
  onOpenChange,
  initialFocus,
}: {
  withField?: boolean;
  footer?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialFocus?: "field" | "sheet";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button data-testid="open-sheet" onClick={() => setOpen(true)}>
        Novo gasto
      </Button>
      <Sheet
        title="Novo gasto"
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next);
          setOpen(next);
        }}
        footer={footer ? <Button block>Registrar</Button> : undefined}
        initialFocus={initialFocus}
      >
        {withField ? <TextField label="Descrição" name="description" /> : <p>Nada a preencher.</p>}
      </Sheet>
    </>
  );
}

async function openSheet(props: Parameters<typeof Harness>[0] = {}) {
  render(<Harness {...props} />);
  await userEvent.click(screen.getByTestId("open-sheet"));
  return screen.findByRole("dialog", { name: "Novo gasto" });
}

describe("Sheet (FR6.5)", () => {
  it("is a dialog named by its title, with the handle, the close and the content", async () => {
    const dialog = await openSheet();
    expect(screen.getByRole("heading", { name: "Novo gasto" })).toHaveClass("type-sheet");
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.getByTestId("sheet-body")).toContainElement(screen.getByLabelText("Descrição"));
    // A sheet at the foot on a phone, a dialog in the middle from 768 px (NFR7).
    expect(dialog).toHaveClass("rounded-t-sheet", "max-w-[480px]", "md:rounded-sheet", "sheet-fit");
    // FR9.1: it rises and goes down; its overlay fades.
    expect(dialog).toHaveClass("motion-sheet");
    expect(screen.getByTestId("sheet-overlay")).toHaveClass("motion-overlay", "bg-overlay");
  });

  it("closes with Fechar and gives the focus back to the button that opened it", async () => {
    const onOpenChange = vi.fn();
    await openSheet({ onOpenChange });
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("open-sheet")).toHaveFocus());
  });

  it("closes with Escape", async () => {
    const onOpenChange = vi.fn();
    await openSheet({ onOpenChange });
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("puts the focus on the first field when it opens", async () => {
    await openSheet();
    await waitFor(() => expect(screen.getByLabelText("Descrição")).toHaveFocus());
  });

  it("puts the focus on Fechar when it has no field", async () => {
    await openSheet({ withField: false });
    await waitFor(() => expect(screen.getByRole("button", { name: "Fechar" })).toHaveFocus());
  });

  it("with initialFocus='sheet' focuses the sheet itself and no field (intent 261215, FR2.1, FR2.2)", async () => {
    const dialog = await openSheet({ initialFocus: "sheet" });
    await waitFor(() => expect(dialog).toHaveFocus());
    expect(screen.getByLabelText("Descrição")).not.toHaveFocus();
    // Announced by its title.
    expect(dialog).toHaveAccessibleName("Novo gasto");
    expect(dialog).toHaveAttribute("tabindex", "-1");
  });

  it("still focuses the first field by default (intent 261215, FR2: only Novo gasto changes)", async () => {
    const dialog = await openSheet();
    expect(dialog).toHaveAttribute("data-initial-focus", "field");
    await waitFor(() => expect(screen.getByLabelText("Descrição")).toHaveFocus());
  });

  it("lets only its body scroll: the sheet itself is not a scrolling box (intent 261215, FR1.2)", async () => {
    const dialog = await openSheet();
    expect(dialog).not.toHaveClass("overflow-y-auto");
    // Its foot is set by sheet-fit, right above the keyboard (FR1.1).
    expect(dialog).not.toHaveClass("bottom-0");
    expect(screen.getByTestId("sheet-body")).toHaveClass("overflow-y-auto", "overscroll-contain");
  });

  it("keeps the main action at the foot, and has no foot without one", async () => {
    await openSheet();
    expect(screen.getByTestId("sheet-footer")).toContainElement(
      screen.getByRole("button", { name: "Registrar" }),
    );
    // The action is outside the part that scrolls.
    expect(screen.getByTestId("sheet-body")).not.toContainElement(
      screen.getByRole("button", { name: "Registrar" }),
    );
  });

  it("without a footer shows no foot", async () => {
    await openSheet({ footer: false });
    expect(screen.queryByTestId("sheet-footer")).not.toBeInTheDocument();
  });
});

describe("the layers of a sheet over another (interaction-spec.md, 'stacked')", () => {
  it("puts each level above the one below it, the overlay included", () => {
    const levels: SheetStackLevel[] = [0, 1, 2];
    for (const level of levels) {
      const { overlay, content } = SHEET_LAYER_OFFSETS[level];
      expect(content, `level ${level}`).toBeGreaterThan(overlay);
      if (level > 0) {
        expect(overlay, `level ${level}`).toBeGreaterThan(
          SHEET_LAYER_OFFSETS[(level - 1) as SheetStackLevel].content,
        );
      }
    }
  });

  it("computes the layer from --layer-sheet, never a number written by hand", () => {
    const { rerender } = render(
      <Sheet title="Cartão" open onOpenChange={vi.fn()}>
        <p>Primeira</p>
      </Sheet>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-stack-level", "0");
    expect(screen.getByRole("dialog")).toHaveClass("z-(--layer-sheet)");
    rerender(
      <Sheet title="Cartão" open onOpenChange={vi.fn()} stackLevel={1}>
        <p>Primeira</p>
      </Sheet>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-stack-level", "1");
    expect(screen.getByRole("dialog")).toHaveClass("z-[calc(var(--layer-sheet)_+_20)]");
    expect(screen.getByTestId("sheet-overlay")).toHaveClass("z-[calc(var(--layer-sheet)_+_10)]");
  });

  it("takes a level out of 0 to 2 as the nearest one", () => {
    expect(sheetStackLevel(undefined)).toBe(0);
    expect(sheetStackLevel(-3)).toBe(0);
    expect(sheetStackLevel(7)).toBe(2);
    expect(sheetStackLevel(1.4)).toBe(1);
    expect(sheetStackLevel(Number.NaN)).toBe(0);
    render(
      <Sheet title="Fatura" open onOpenChange={vi.fn()} stackLevel={9}>
        <p>Terceira</p>
      </Sheet>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-stack-level", "2");
    expect(screen.getByRole("dialog")).toHaveClass("z-[calc(var(--layer-sheet)_+_40)]");
  });
});
