// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCROLL_FALLBACK_MS, ViewportFit } from "./ViewportFit";

// Intent 261209 (FR2.1 to FR2.3): the visible height follows `visualViewport`, and a field focused
// inside a dialog is scrolled into the visible area once that area changes.

class FakeVisualViewport extends EventTarget {
  height = 800;
  resizeTo(height: number) {
    this.height = height;
    this.dispatchEvent(new Event("resize"));
  }
}

let viewport: FakeVisualViewport;
let scrollIntoView: ReturnType<typeof vi.fn>;
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

function setViewport(value: FakeVisualViewport | undefined) {
  Object.defineProperty(window, "visualViewport", { value, configurable: true });
}

function dialogWithField() {
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  const input = document.createElement("input");
  dialog.append(input);
  document.body.append(dialog);
  return { dialog, input };
}

beforeEach(() => {
  viewport = new FakeVisualViewport();
  setViewport(viewport);
  scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollIntoView =
    scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
});

afterEach(() => {
  vi.useRealTimers();
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  document.body.innerHTML = "";
  document.documentElement.style.removeProperty("--app-vh");
});

describe("ViewportFit (intent 261209, FR2)", () => {
  it("writes the visible height on --app-vh and follows its resize (FR2.2, FR2.3)", () => {
    render(<ViewportFit />);
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("800px");
    act(() => viewport.resizeTo(399.6));
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("400px");
  });

  it("scrolls the field focused in a dialog to the middle once the visible area shrinks (FR2.1)", () => {
    render(<ViewportFit />);
    const { input } = dialogWithField();
    act(() => input.focus());
    expect(scrollIntoView).not.toHaveBeenCalled();
    act(() => viewport.resizeTo(400));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", inline: "nearest" });
  });

  it("still scrolls the field when the keyboard was already open (no resize)", () => {
    vi.useFakeTimers();
    render(<ViewportFit />);
    const { input } = dialogWithField();
    act(() => input.focus());
    act(() => vi.advanceTimersByTime(SCROLL_FALLBACK_MS));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("leaves fields outside a dialog alone", () => {
    vi.useFakeTimers();
    render(<ViewportFit />);
    const input = document.createElement("input");
    document.body.append(input);
    act(() => input.focus());
    act(() => viewport.resizeTo(400));
    act(() => vi.advanceTimersByTime(SCROLL_FALLBACK_MS));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("does not scroll a field that lost the focus before the area changed", () => {
    render(<ViewportFit />);
    const { input } = dialogWithField();
    act(() => input.focus());
    act(() => input.blur());
    act(() => viewport.resizeTo(400));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("changes nothing without visualViewport", () => {
    setViewport(undefined);
    const { unmount } = render(<ViewportFit />);
    const { input } = dialogWithField();
    act(() => input.focus());
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
    expect(scrollIntoView).not.toHaveBeenCalled();
    unmount();
  });

  it("removes --app-vh and its listeners when unmounted", () => {
    const { unmount } = render(<ViewportFit />);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
    act(() => viewport.resizeTo(300));
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
  });
});
