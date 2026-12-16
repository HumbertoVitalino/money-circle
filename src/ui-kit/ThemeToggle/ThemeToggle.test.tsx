// @vitest-environment jsdom
// Intent 261214 (FR4.1 to FR4.4, NFR7): the sun or the moon at the top of every screen.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Theme } from "@/account/domain/theme";
import { fakeDeviceTheme } from "@/testing/device-theme";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { ThemeSelector } from "@/ui-kit/ThemeSelector/ThemeSelector";
import { ThemeToggle } from "./ThemeToggle";

const save = vi.fn(async () => ({ ok: true }));
const formAction = vi.fn(async () => undefined);

function page(initial: Theme) {
  return (
    <ThemeProvider initial={initial} save={save} formAction={formAction}>
      <ThemeToggle />
      <ThemeSelector />
    </ThemeProvider>
  );
}

beforeEach(() => {
  save.mockClear();
  formAction.mockClear();
  fakeDeviceTheme(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.className = "";
});

describe("ThemeToggle", () => {
  it.each([
    ["light", "Usar tema escuro", "moon"],
    ["dark", "Usar tema claro", "sun"],
  ] as const)("in the %s theme its name is the action, %s", (theme, name, icon) => {
    render(page(theme));
    const button = screen.getByRole("button", { name });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(button.querySelector("svg")).toHaveAttribute("data-icon", icon);
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    // NFR7: a touch target of at least 44 × 44 px.
    expect(button).toHaveClass("size-11");
  });

  it("changes the theme and the name, keeping the focus on the same button", async () => {
    render(page("light"));
    const button = screen.getByRole("button", { name: "Usar tema escuro" });
    await userEvent.click(button);
    expect(document.documentElement).toHaveClass("dark");
    expect(button).toHaveAccessibleName("Usar tema claro");
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(document.documentElement).toHaveClass("light");
    expect(button).toHaveAccessibleName("Usar tema escuro");
    expect(button).toHaveFocus();
    expect(save.mock.calls).toEqual([[{ theme: "dark" }], [{ theme: "light" }]]);
    // With JavaScript the form is not posted: the page does not reload.
    expect(formAction).not.toHaveBeenCalled();
  });

  it.each([
    [false, "Usar tema escuro", "dark"],
    [true, "Usar tema claro", "light"],
  ] as const)(
    "under Automático (device dark: %s) offers the other theme",
    async (dark, name, next) => {
      fakeDeviceTheme(dark);
      render(page("automatic"));
      expect(screen.getByRole("radio", { name: "Automático" })).toBeChecked();
      await userEvent.click(screen.getByRole("button", { name }));
      expect(document.documentElement).toHaveClass(next);
      expect(save).toHaveBeenCalledWith({ theme: next });
    },
  );

  it("is one choice with Tema of Perfil, both ways (FR4.4)", async () => {
    render(page("automatic"));
    await userEvent.click(screen.getByRole("button", { name: "Usar tema escuro" }));
    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Claro" }));
    expect(screen.getByRole("button", { name: "Usar tema escuro" })).toBeInTheDocument();
  });

  it("comes from the server as a form that posts the choice (no JavaScript)", () => {
    const server = document.createElement("div");
    server.innerHTML = renderToString(page("dark"));
    const buttons = [...server.querySelectorAll("form button")];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAttribute("type", "submit");
    expect(buttons[0]).toHaveAttribute("name", "theme");
    expect(buttons[0]).toHaveAttribute("value", "light");
  });

  it("from the server, under Automático, the CSS of the device picks one of the two", () => {
    const server = document.createElement("div");
    server.innerHTML = renderToString(page("automatic"));
    const [toDark, toLight] = [...server.querySelectorAll("form button")];
    expect(toDark).toHaveAttribute("value", "dark");
    expect(toDark).toHaveClass("dark:hidden");
    expect(toLight).toHaveAttribute("value", "light");
    expect(toLight).toHaveClass("hidden", "dark:inline-flex");
  });

  it("shows nothing out of the ThemeProvider", () => {
    const { container } = render(<ThemeToggle />);
    expect(container).toBeEmptyDOMElement();
  });
});
