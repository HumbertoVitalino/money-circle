"use client";

// Intent 261209 (FR2.1 to FR2.3): keeps the fields of the sheets and dialogs above the phone's
// keyboard. The page already asks the keyboard to resize the layout (`interactiveWidget:
// "resizes-content"` in src/app/layout.tsx), which Chrome on Android follows; where the browser
// ignores it (Safari on the iPhone, where the keyboard covers the page without shrinking it):
// - `--app-vh` on <html> carries the height of the visible area (`window.visualViewport`), which
//   shrinks when the keyboard opens; `.sheet-fit` (src/app/globals.css) caps the sheets with it;
// - intent 261215 (FR1.1 to FR1.4): `--keyboard-inset` carries how much of the foot of the page the
//   keyboard covers, `innerHeight - visualViewport.height - visualViewport.offsetTop` (0 on Android,
//   where the page shrinks with it); `.sheet-fit` lifts the sheet by it, so the foot of the sheet sits
//   right above the keyboard and goes back to the foot of the screen when the keyboard closes. Both
//   follow the `resize` and the `scroll` of the visible area;
// - a field focused inside a dialog is brought into view once that area has changed (or shortly
//   after, when the keyboard was already open) by scrolling only the nearest scrolling box inside
//   the dialog (the body of the sheet), never the page behind it (FR1.2), until the field is between
//   the top of that box and the top edge of the keyboard.
// Without `visualViewport` nothing changes: `.sheet-fit` falls back to `100dvh` and no inset.
import { useEffect } from "react";

const DIALOG = '[role="dialog"], [role="alertdialog"]';
const FIELD = "input, textarea, select, [contenteditable='true']";
/** When the visible area does not change (keyboard already open), scroll after this delay. */
export const SCROLL_FALLBACK_MS = 350;
/** The room kept between the field and the edges of the visible part of the box. */
export const REVEAL_MARGIN_PX = 16;

function isDialogField(target: EventTarget | null): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(FIELD) && target.closest(DIALOG) !== null;
}

/** The nearest box that scrolls, between the field and its dialog (the dialog included). */
function scrollBoxOf(field: HTMLElement): HTMLElement | null {
  const dialog = field.closest(DIALOG);
  for (let node = field.parentElement; node; node = node.parentElement) {
    const { overflowY } = window.getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    if (node === dialog) return null;
  }
  return null;
}

/** How much of the foot of the layout the keyboard covers, in whole pixels (never negative). */
export function keyboardInset(viewport: Pick<VisualViewport, "height" | "offsetTop">): number {
  return Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
}

function reveal(field: HTMLElement, viewport: VisualViewport) {
  if (!field.isConnected) return;
  const box = scrollBoxOf(field);
  if (!box) return;
  const boxRect = box.getBoundingClientRect();
  const fieldRect = field.getBoundingClientRect();
  // The part of the box the person sees: below its top and above the top edge of the keyboard.
  const visibleTop = Math.max(boxRect.top, viewport.offsetTop);
  const visibleBottom = Math.min(boxRect.bottom, viewport.offsetTop + viewport.height);
  let delta = 0;
  if (fieldRect.bottom + REVEAL_MARGIN_PX > visibleBottom) {
    delta = fieldRect.bottom + REVEAL_MARGIN_PX - visibleBottom;
  }
  // A field taller than the room left keeps its top in view.
  if (fieldRect.top - delta - REVEAL_MARGIN_PX < visibleTop) {
    delta = fieldRect.top - REVEAL_MARGIN_PX - visibleTop;
  }
  if (delta !== 0) box.scrollTop += Math.round(delta);
}

export function ViewportFit(): null {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let pending: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      clearTimeout(timer);
      const field = pending;
      pending = null;
      if (field && document.activeElement === field) reveal(field, viewport);
    };

    const update = () => {
      root.style.setProperty("--app-vh", `${Math.round(viewport.height)}px`);
      root.style.setProperty("--keyboard-inset", `${keyboardInset(viewport)}px`);
      flush();
    };

    const focusIn = (event: FocusEvent) => {
      if (!isDialogField(event.target)) return;
      pending = event.target;
      clearTimeout(timer);
      timer = setTimeout(flush, SCROLL_FALLBACK_MS);
    };

    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    document.addEventListener("focusin", focusIn);
    return () => {
      clearTimeout(timer);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.removeEventListener("focusin", focusIn);
      root.style.removeProperty("--app-vh");
      root.style.removeProperty("--keyboard-inset");
    };
  }, []);

  return null;
}
