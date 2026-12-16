// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TextField } from "./TextField";

// NFR8.1: the labelled field with its error tied to it. Intent 261214, U3 (design-system-mapping.md):
// 14 px corners, the 1.5 px border of the fields and a 2 px focus in the colour of the text.
describe("TextField", () => {
  it("is named by its label and passes what it gets to the input", async () => {
    const onChange = vi.fn();
    render(<TextField label="Descrição" name="description" onChange={onChange} />);
    const input = screen.getByRole("textbox", { name: "Descrição" });
    expect(input).toHaveAttribute("name", "description");
    await userEvent.type(input, "Mercado");
    expect(input).toHaveValue("Mercado");
    expect(onChange).toHaveBeenCalled();
  });

  it("draws the field of the Aconchego identity", () => {
    render(<TextField label="Descrição" />);
    expect(screen.getByRole("textbox", { name: "Descrição" })).toHaveClass(
      "rounded-field",
      "border-[1.5px]",
      "border-input",
      "focus-visible:ring-2",
      "focus-visible:ring-foreground",
    );
  });

  it("ties the hint to the field while there is no error", () => {
    render(<TextField label="Nome do cartão" hint="Até 40 caracteres." />);
    expect(screen.getByRole("textbox", { name: "Nome do cartão" })).toHaveAccessibleDescription(
      "Até 40 caracteres.",
    );
    expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-invalid");
  });

  it("shows the error in place of the hint, tied to the field and marked invalid", () => {
    render(<TextField label="Nome do cartão" hint="Até 40 caracteres." error="Escreva um nome." />);
    const input = screen.getByRole("textbox", { name: "Nome do cartão" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Escreva um nome.");
    expect(input).toHaveClass("border-destructive");
    expect(screen.queryByText("Até 40 caracteres.")).not.toBeInTheDocument();
  });

  it("without hint or error describes nothing", () => {
    render(<TextField label="Email" type="email" />);
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).toHaveAttribute("type", "email");
  });

  it("gives each field its own id, so two labels never point to the same input", () => {
    render(
      <>
        <TextField label="Nome" />
        <TextField label="Apelido" />
      </>,
    );
    const [first, second] = screen.getAllByRole("textbox");
    expect(first!.id).not.toBe(second!.id);
  });
});
