"use client";

// Intent 261209 (FR2.1 to FR2.3): keeps the fields of the sheets and dialogs above the phone's
// keyboard. The page already asks the keyboard to resize the layout (`interactiveWidget:
// "resizes-content"` in src/app/layout.tsx); where the browser ignores it, two things help:
// - `--app-vh` on <html> carries the height of the visible area (`window.visualViewport`), which
//   shrinks when the keyboard opens; `.sheet-fit` (src/app/globals.css) caps the sheets with it;
// - a field focused inside a dialog is scrolled to the middle of the visible area once that area
//   has changed (or shortly after, when the keyboard was already open).
// Without `visualViewport` nothing changes: `.sheet-fit` falls back to `100dvh`.
import { useEffect } from "react";

const DIALOG = '[role="dialog"], [role="alertdialog"]';
const FIELD = "input, textarea, select, [contenteditable='true']";
/** When the visible area does not change (keyboard already open), scroll after this delay. */
export const SCROLL_FALLBACK_MS = 350;

function isDialogField(target: EventTarget | null): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(FIELD) && target.closest(DIALOG) !== null;
}

function reveal(field: HTMLElement) {
  if (!field.isConnected || typeof field.scrollIntoView !== "function") return;
  field.scrollIntoView({ block: "center", inline: "nearest" });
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
      if (field && document.activeElement === field) reveal(field);
    };

    const resize = () => {
      root.style.setProperty("--app-vh", `${Math.round(viewport.height)}px`);
      flush();
    };

    const focusIn = (event: FocusEvent) => {
      if (!isDialogField(event.target)) return;
      pending = event.target;
      clearTimeout(timer);
      timer = setTimeout(flush, SCROLL_FALLBACK_MS);
    };

    resize();
    viewport.addEventListener("resize", resize);
    document.addEventListener("focusin", focusIn);
    return () => {
      clearTimeout(timer);
      viewport.removeEventListener("resize", resize);
      document.removeEventListener("focusin", focusIn);
      root.style.removeProperty("--app-vh");
    };
  }, []);

  return null;
}
