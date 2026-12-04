// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { isSplitFormContext, SplitModeField, SplitModeSection } from "./SplitModeSection";

// BR20.7, AC5.3.1, NFR8.6: "Dividida / Individual" in "Mais opções" and on the edit screen.

describe("SplitModeSection (T4, T6)", () => {
  it("comes with Dividida checked and changes to Individual with the keyboard", async () => {
    const setSplitMode = vi.fn();
    render(<SplitModeSection ctx={{ kind: "expense", splitMode: "split", setSplitMode }} />);
    expect(screen.getByRole("group", { name: "Divisão da despesa" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Dividida" })).toBeChecked();
    screen.getByRole("radio", { name: "Dividida" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(setSplitMode).toHaveBeenCalledWith("individual");
  });

  it("shows nothing for an income or a context of another owner", () => {
    const { container, rerender } = render(
      <SplitModeSection ctx={{ kind: "income", splitMode: "split", setSplitMode: vi.fn() }} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<SplitModeSection ctx={{ description: "", setDescription: vi.fn() }} />);
    expect(container).toBeEmptyDOMElement();
    expect(isSplitFormContext(null)).toBe(false);
  });

  it("the field keeps its own test ids for the edit screen", async () => {
    const onChange = vi.fn();
    render(<SplitModeField value="individual" onChange={onChange} testId="edit-split-mode" />);
    expect(screen.getByTestId("edit-split-mode-individual")).toBeChecked();
    await userEvent.click(screen.getByTestId("edit-split-mode-split"));
    expect(onChange).toHaveBeenCalledWith("split");
  });
});
