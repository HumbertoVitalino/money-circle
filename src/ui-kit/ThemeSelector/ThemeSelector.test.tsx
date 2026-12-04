// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeSelector } from "./ThemeSelector";

// F7.2; BR21.15; NFR8.7: a labelled radio group, applied at once on <html>.
afterEach(() => {
  document.documentElement.classList.remove("light", "dark");
});

describe("ThemeSelector", () => {
  it("is a radio group named Tema with the three choices", () => {
    render(<ThemeSelector value="automatic" onChange={vi.fn(async () => true)} />);
    const group = screen.getByRole("radiogroup", { name: "Tema" });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual([
      "automatic",
      "light",
      "dark",
    ]);
    expect(screen.getByRole("radio", { name: "Automático" })).toBeChecked();
  });

  it("applies a choice on <html> at once and asks the server to keep it", async () => {
    const onChange = vi.fn(async () => true);
    render(<ThemeSelector value="automatic" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(onChange).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
  });

  it("removes the class for Automático, following the device", async () => {
    document.documentElement.classList.add("light");
    render(<ThemeSelector value="light" onChange={vi.fn(async () => true)} />);
    await userEvent.click(screen.getByRole("radio", { name: "Automático" }));
    expect(document.documentElement).not.toHaveClass("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("goes back to the previous choice when the server does not keep it", async () => {
    render(<ThemeSelector value="light" onChange={vi.fn(async () => false)} />);
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked());
    expect(document.documentElement).toHaveClass("light");
  });

  it("chooses with the space key on a focused option (the arrows are covered end to end)", async () => {
    const onChange = vi.fn(async () => true);
    render(<ThemeSelector value="automatic" onChange={onChange} />);
    screen.getByRole("radio", { name: "Claro" }).focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked());
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("starts on the choice kept in the cookie", () => {
    render(<ThemeSelector value="dark" onChange={vi.fn(async () => true)} />);
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
  });
});
