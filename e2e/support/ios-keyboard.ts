import { expect, type Locator, type Page } from "@playwright/test";

// Intent 261215 (NFR3): the iPhone's keyboard covers the foot of the page without shrinking it
// (Safari ignores `interactiveWidget: "resizes-content"`). Chromium shows no keyboard, so this
// script, run before the page, puts a fake `window.visualViewport` in place: while a field has the
// focus the visible area is `KEYBOARD_PX` shorter than the page (and, with `shift`, starts
// `shift` px down the page, as when Safari pans it); when no field has it, the area is the page.
// `innerHeight` never changes, as on the iPhone.

export const KEYBOARD_PX = 320;

export interface FakeKeyboardOptions {
  /** How far down the page the visible area starts while the keyboard is open. */
  shift?: number;
}

export async function fakeIphoneKeyboard(page: Page, { shift = 0 }: FakeKeyboardOptions = {}) {
  await page.addInitScript(
    ({ keyboard, offset }) => {
      const viewport = new EventTarget();
      const state = { open: false };
      const FIELD = "input:not([type='hidden']), textarea, select, [contenteditable='true']";
      Object.defineProperties(viewport, {
        height: { get: () => window.innerHeight - (state.open ? keyboard + offset : 0) },
        width: { get: () => window.innerWidth },
        offsetTop: { get: () => (state.open ? offset : 0) },
        offsetLeft: { get: () => 0 },
        pageTop: { get: () => window.scrollY + (state.open ? offset : 0) },
        pageLeft: { get: () => window.scrollX },
        scale: { get: () => 1 },
      });
      Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
      const update = () => {
        const active = document.activeElement;
        const open = active instanceof HTMLElement && active.matches(FIELD);
        if (open === state.open) return;
        state.open = open;
        viewport.dispatchEvent(new Event("resize"));
        viewport.dispatchEvent(new Event("scroll"));
      };
      document.addEventListener("focusin", update);
      document.addEventListener("focusout", () => setTimeout(update, 0));
    },
    { keyboard: KEYBOARD_PX, offset: shift },
  );
}

/** The top edge of the keyboard, in the page's coordinates. */
export async function keyboardTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const viewport = window.visualViewport!;
    return viewport.offsetTop + viewport.height;
  });
}

/**
 * FR1.1, FR1.2: the focused field is whole between the top of the sheet and the top edge of the
 * keyboard, the foot of the sheet sits right above the keyboard, and the page did not scroll.
 */
export async function expectAboveKeyboard(page: Page, sheet: Locator, field: Locator) {
  await expect(field).toBeFocused();
  await expect(async () => {
    const top = await keyboardTop(page);
    const sheetBox = await sheet.boundingBox();
    const fieldBox = await field.boundingBox();
    expect(sheetBox, "the sheet is on screen").not.toBeNull();
    expect(fieldBox, "the field is on screen").not.toBeNull();
    // The foot of the sheet is at the top edge of the keyboard.
    expect(Math.abs(sheetBox!.y + sheetBox!.height - top)).toBeLessThanOrEqual(2);
    // The field is whole above the keyboard and inside the sheet.
    expect(fieldBox!.y + fieldBox!.height).toBeLessThanOrEqual(top + 1);
    expect(fieldBox!.y).toBeGreaterThanOrEqual(sheetBox!.y - 1);
    // The page behind did not move.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }).toPass({ timeout: 5_000 });
}

/** FR1.3: with the keyboard closed, the foot of the sheet is back at the foot of the screen. */
export async function expectAtFoot(page: Page, sheet: Locator) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(async () => {
    const box = await sheet.boundingBox();
    const height = await page.evaluate(() => window.innerHeight);
    expect(box).not.toBeNull();
    expect(Math.abs(box!.y + box!.height - height)).toBeLessThanOrEqual(2);
  }).toPass({ timeout: 5_000 });
}
