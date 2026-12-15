// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Theme } from "@/account/domain/theme";
import { fakeDeviceTheme } from "@/testing/device-theme";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { ThemeSelector } from "./ThemeSelector";

// F7.2; BR21.15; NFR8.7: a labelled radio group, applied at once on <html>. Intent 261214 (FR4.4):
// over the one choice of the page.
function open(initial: Theme, save = vi.fn(async () => ({ ok: true }))) {
  render(
    <ThemeProvider initial={initial} save={save} formAction={async () => undefined}>
      <ThemeSelector />
    </ThemeProvider>,
  );
  return save;
}

beforeEach(() => void fakeDeviceTheme(false));
afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("light", "dark");
});

describe("ThemeSelector", () => {
  it("is a radio group named Tema with the three choices", () => {
    open("automatic");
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
    const save = open("automatic");
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(save).toHaveBeenCalledWith({ theme: "dark" });
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
  });

  it("removes the class for Automático, following the device", async () => {
    document.documentElement.classList.add("light");
    open("light");
    await userEvent.click(screen.getByRole("radio", { name: "Automático" }));
    expect(document.documentElement).not.toHaveClass("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("goes back to the previous choice when the server does not keep it", async () => {
    open(
      "light",
      vi.fn(async () => ({ ok: false })),
    );
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked());
    expect(document.documentElement).toHaveClass("light");
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível guardar o tema.");
  });

  it("chooses with the space key on a focused option (the arrows are covered end to end)", async () => {
    const save = open("automatic");
    screen.getByRole("radio", { name: "Claro" }).focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked());
    expect(save).toHaveBeenCalledWith({ theme: "light" });
  });

  it("starts on the choice kept in the cookie", () => {
    open("dark");
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
  });
});
