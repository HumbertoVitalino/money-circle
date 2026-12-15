// @vitest-environment jsdom
// Intent 261214 (FR4.1 to FR4.6): the one choice of the page, seen at once, kept by the server and
// undone when the server does not keep it.
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Theme, THEMES } from "@/account/domain/theme";
import { fakeDeviceTheme } from "@/testing/device-theme";
import { THEME_BAR_COLORS } from "@/ui-kit/brand/brand-colors";
import { THEME_SAVE_FAILED, ThemeProvider, useThemeChoice } from "./ThemeProvider";

const formAction = vi.fn(async () => undefined);
const html = document.documentElement;

function Choices() {
  const choice = useThemeChoice();
  if (!choice) return <p>sem tema</p>;
  return (
    <>
      <p data-testid="state">{`${choice.theme}/${choice.shown}`}</p>
      {THEMES.map((theme) => (
        <button key={theme} onClick={() => choice.choose(theme)}>
          {theme}
        </button>
      ))}
    </>
  );
}

function open(initial: Theme, save: (input: { theme: string }) => Promise<{ ok: boolean }>) {
  return render(
    <ThemeProvider initial={initial} save={save} formAction={formAction}>
      <Choices />
    </ThemeProvider>,
  );
}

/** The tags the server writes (generateViewport in src/app/layout.tsx). */
function barTags(...tags: { media?: string; content: string }[]) {
  document.head.innerHTML = tags
    .map(
      ({ media, content }) =>
        `<meta name="theme-color"${media ? ` media="${media}"` : ""} content="${content}">`,
    )
    .join("");
}
const barColors = () =>
  [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content);

const tap = (name: Theme) => userEvent.click(screen.getByRole("button", { name }));

/** Answers the test gives by hand, in the order it wants. */
function slowSave() {
  const answers: ((ok: boolean) => void)[] = [];
  const save = vi.fn(
    () =>
      new Promise<{ ok: boolean }>((resolve) => {
        answers.push((ok) => resolve({ ok }));
      }),
  );
  return { save, answer: (index: number, ok: boolean) => act(async () => answers[index]?.(ok)) };
}

beforeEach(() => {
  html.className = "fontes";
  fakeDeviceTheme(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.head.innerHTML = "";
  html.className = "";
});

describe("ThemeProvider", () => {
  it("puts the choice on <html> at once and asks the server to keep it", async () => {
    const { save } = slowSave();
    open("automatic", save);
    expect(html).not.toHaveClass("light");
    await tap("dark");
    // The server has not answered yet.
    expect(html).toHaveClass("fontes", "dark");
    expect(save).toHaveBeenCalledExactlyOnceWith({ theme: "dark" });
    await tap("light");
    expect(html).toHaveClass("light");
    expect(html).not.toHaveClass("dark");
    await tap("automatic");
    expect(html.className).toBe("fontes");
  });

  it("under Automático shows the theme of the device and follows it while open", async () => {
    const device = fakeDeviceTheme(true);
    const { unmount } = open("automatic", async () => ({ ok: true }));
    expect(screen.getByTestId("state")).toHaveTextContent("automatic/dark");
    // Nothing fixed on <html>: the CSS follows the device.
    expect(html).not.toHaveClass("dark");
    act(() => device.set(false));
    expect(screen.getByTestId("state")).toHaveTextContent("automatic/light");
    unmount();
    expect(device.listeners.size).toBe(0);
  });

  it("changes the colour of the browser bar with the theme (FR4.5)", async () => {
    barTags(
      { media: "(prefers-color-scheme: light)", content: THEME_BAR_COLORS.light },
      { media: "(prefers-color-scheme: dark)", content: THEME_BAR_COLORS.dark },
    );
    open("automatic", async () => ({ ok: true }));
    expect(barColors()).toEqual([THEME_BAR_COLORS.light, THEME_BAR_COLORS.dark]);
    await tap("dark");
    expect(barColors()).toEqual([THEME_BAR_COLORS.dark, THEME_BAR_COLORS.dark]);
    await tap("automatic");
    expect(barColors()).toEqual([THEME_BAR_COLORS.light, THEME_BAR_COLORS.dark]);
  });

  it("back to Automático from a page that came with one fixed colour, it follows the device", async () => {
    fakeDeviceTheme(true);
    barTags({ content: THEME_BAR_COLORS.light });
    open("light", async () => ({ ok: true }));
    await tap("automatic");
    expect(barColors()).toEqual([THEME_BAR_COLORS.dark]);
  });

  it("goes back with a notice when the server does not keep the choice, and the notice leaves", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    open("light", async () => ({ ok: false }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole("button", { name: "dark" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(THEME_SAVE_FAILED);
    expect(html).toHaveClass("light");
    expect(html).not.toHaveClass("dark");
    act(() => vi.advanceTimersByTime(8_000));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a request that breaks is a failure too, and the next tap clears the notice", async () => {
    const save = vi
      .fn<(input: { theme: string }) => Promise<{ ok: boolean }>>()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue({ ok: true });
    open("automatic", save);
    await tap("dark");
    expect(await screen.findByTestId("theme-error")).toBeInTheDocument();
    await tap("dark");
    await waitFor(() => expect(screen.queryByTestId("theme-error")).not.toBeInTheDocument());
    expect(html).toHaveClass("dark");
  });

  it("the late answer of an older tap never undoes a newer one", async () => {
    const { save, answer } = slowSave();
    open("automatic", save);
    await tap("dark");
    await tap("light");
    await answer(1, true);
    expect(html).toHaveClass("light");
    await answer(0, false);
    expect(html).toHaveClass("light");
    expect(screen.queryByTestId("theme-error")).not.toBeInTheDocument();
  });

  it("when the last of two taps is not kept, it goes back to the one the server kept", async () => {
    const { save, answer } = slowSave();
    open("automatic", save);
    await tap("dark");
    await tap("light");
    await answer(1, false);
    // The first tap has no answer yet: nothing to go back to for sure.
    expect(html).toHaveClass("light");
    await answer(0, true);
    expect(html).toHaveClass("dark");
    expect(screen.getByTestId("theme-error")).toBeInTheDocument();
  });

  it("keeps the last tap when the server brings the page again with an older class", async () => {
    const { save } = slowSave();
    const tree = (
      <ThemeProvider initial="automatic" save={save} formAction={formAction}>
        <Choices />
      </ThemeProvider>
    );
    const { rerender } = render(tree);
    await tap("light");
    // The answer of an older tap: the new <html> and the provider come in the same commit.
    html.className = "fontes dark";
    rerender(
      <ThemeProvider initial="dark" save={save} formAction={formAction}>
        <Choices />
      </ThemeProvider>,
    );
    expect(html).toHaveClass("light");
    expect(html).not.toHaveClass("dark");
  });

  it("out of the provider there is no choice", () => {
    render(<Choices />);
    expect(screen.getByText("sem tema")).toBeInTheDocument();
  });
});
