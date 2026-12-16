// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REVEAL_MARGIN_PX, SCROLL_FALLBACK_MS, ViewportFit } from "./ViewportFit";

// Intent 261209 (FR2.1 to FR2.3): the visible height follows `visualViewport`, and a field focused
// inside a dialog is brought into the visible area once that area changes.
// Intent 261215 (FR1.1 to FR1.4): `--keyboard-inset` carries the part of the page the iPhone's
// keyboard covers, and the field is brought into view by scrolling the body of the dialog only.

const PAGE_HEIGHT = 800;

class FakeVisualViewport extends EventTarget {
  height = PAGE_HEIGHT;
  offsetTop = 0;
  width = 412;
  resizeTo(height: number, offsetTop = this.offsetTop) {
    this.height = height;
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event("resize"));
  }
  scrollTo(offsetTop: number) {
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event("scroll"));
  }
}

let viewport: FakeVisualViewport;
const originalInnerHeight = window.innerHeight;

function setViewport(value: FakeVisualViewport | undefined) {
  Object.defineProperty(window, "visualViewport", { value, configurable: true });
}

function setInnerHeight(height: number) {
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
}

function rect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 412,
    width: 412,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

/**
 * A dialog like the Sheet: a scrolling body (from 100 px to the foot of the page) with a field
 * at `fieldTop` inside it; the field's place follows the scroll of the body.
 */
function dialogWithField(fieldTop = 600) {
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  const body = document.createElement("div");
  body.style.overflowY = "auto";
  const input = document.createElement("input");
  body.append(input);
  dialog.append(body);
  document.body.append(dialog);
  body.getBoundingClientRect = () => rect(100, PAGE_HEIGHT - 100);
  input.getBoundingClientRect = () => rect(fieldTop - body.scrollTop, 48);
  return { dialog, body, input };
}

function inset() {
  return document.documentElement.style.getPropertyValue("--keyboard-inset");
}

beforeEach(() => {
  setInnerHeight(PAGE_HEIGHT);
  viewport = new FakeVisualViewport();
  setViewport(viewport);
});

afterEach(() => {
  vi.useRealTimers();
  setInnerHeight(originalInnerHeight);
  document.body.innerHTML = "";
  document.documentElement.style.removeProperty("--app-vh");
  document.documentElement.style.removeProperty("--keyboard-inset");
});

describe("ViewportFit (intent 261209, FR2)", () => {
  it("writes the visible height on --app-vh and follows its resize (FR2.2, FR2.3)", () => {
    render(<ViewportFit />);
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("800px");
    act(() => viewport.resizeTo(399.6));
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("400px");
  });

  it("still brings the field into view when the keyboard was already open (no resize)", () => {
    vi.useFakeTimers();
    render(<ViewportFit />);
    act(() => viewport.resizeTo(400));
    const { body, input } = dialogWithField();
    act(() => input.focus());
    expect(body.scrollTop).toBe(0);
    act(() => vi.advanceTimersByTime(SCROLL_FALLBACK_MS));
    expect(body.scrollTop).toBeGreaterThan(0);
  });

  it("leaves fields outside a dialog alone", () => {
    vi.useFakeTimers();
    render(<ViewportFit />);
    const input = document.createElement("input");
    document.body.append(input);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    act(() => input.focus());
    act(() => viewport.resizeTo(400));
    act(() => vi.advanceTimersByTime(SCROLL_FALLBACK_MS));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it("does not scroll a field that lost the focus before the area changed", () => {
    render(<ViewportFit />);
    const { body, input } = dialogWithField();
    act(() => input.focus());
    act(() => input.blur());
    act(() => viewport.resizeTo(400));
    expect(body.scrollTop).toBe(0);
  });

  it("changes nothing without visualViewport", () => {
    setViewport(undefined);
    const { unmount } = render(<ViewportFit />);
    const { body, input } = dialogWithField();
    act(() => input.focus());
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
    expect(inset()).toBe("");
    expect(body.scrollTop).toBe(0);
    unmount();
  });

  it("removes --app-vh, --keyboard-inset and its listeners when unmounted", () => {
    const { unmount } = render(<ViewportFit />);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
    expect(inset()).toBe("");
    act(() => viewport.resizeTo(300, 200));
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("");
    expect(inset()).toBe("");
  });
});

describe("ViewportFit and the iPhone's keyboard (intent 261215, FR1)", () => {
  it("writes the part of the page the keyboard covers on --keyboard-inset (FR1.1)", () => {
    render(<ViewportFit />);
    expect(inset()).toBe("0px");
    // The iPhone's keyboard covers 340 px of the page, which keeps its height; Safari also moves
    // the visible area 40 px down the page.
    act(() => viewport.resizeTo(420, 40));
    expect(inset()).toBe("340px");
    act(() => viewport.scrollTo(60));
    expect(inset()).toBe("320px");
  });

  it("writes 0 when the page shrinks with the keyboard, as on Android (FR1.4)", () => {
    render(<ViewportFit />);
    setInnerHeight(460);
    act(() => viewport.resizeTo(460));
    expect(inset()).toBe("0px");
    expect(document.documentElement.style.getPropertyValue("--app-vh")).toBe("460px");
  });

  it("goes back to 0 when the keyboard closes (FR1.3)", () => {
    render(<ViewportFit />);
    act(() => viewport.resizeTo(420, 40));
    expect(inset()).toBe("340px");
    act(() => viewport.resizeTo(PAGE_HEIGHT, 0));
    expect(inset()).toBe("0px");
  });

  it("scrolls the body of the dialog, never the page, until the field is above the keyboard (FR1.1, FR1.2)", () => {
    render(<ViewportFit />);
    const { body, input } = dialogWithField(600);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    act(() => input.focus());
    // The keyboard covers the foot of the page: the visible area ends at 420 px.
    act(() => viewport.resizeTo(420));
    const field = input.getBoundingClientRect();
    expect(field.bottom + REVEAL_MARGIN_PX).toBeLessThanOrEqual(420);
    expect(field.top).toBeGreaterThanOrEqual(100);
    expect(body.scrollTop).toBe(600 + 48 + REVEAL_MARGIN_PX - 420);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it("scrolls the body back up for a field hidden above its top", () => {
    render(<ViewportFit />);
    const { body, input } = dialogWithField(300);
    body.scrollTop = 250;
    act(() => input.focus());
    act(() => viewport.resizeTo(420));
    expect(input.getBoundingClientRect().top).toBe(100 + REVEAL_MARGIN_PX);
    expect(body.scrollTop).toBe(300 - 100 - REVEAL_MARGIN_PX);
  });

  it("leaves a field that is already in view where it is", () => {
    render(<ViewportFit />);
    const { body, input } = dialogWithField(200);
    act(() => input.focus());
    act(() => viewport.resizeTo(420));
    expect(body.scrollTop).toBe(0);
  });
});
