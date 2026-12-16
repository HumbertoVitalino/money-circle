import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Intent 261206, U5 (NFR1.52, NFR1.53; the same care as the panel's first-part.test.ts). The LCP
// of the invoice is the title of its summary. Sent in a streamed boundary (a loading.tsx on
// /cartoes or below, or a Suspense in the page), it is revealed only after the document's load,
// and Lighthouse's simulation puts it after every script: the reference invoice went above 3 s
// (verify on PR #11: 912, 3085 and 3321 ms; locally, with a Suspense only, 3058 to 3313 ms). The
// page waits for its one read and sends the header in the first part of the response.
const APP = join(process.cwd(), "src", "app");
const CARDS = join(APP, "(app)", "cartoes");

describe("the first part of the invoice's response (NFR1.52)", () => {
  it.each([
    join(APP, "loading.tsx"),
    join(APP, "(app)", "loading.tsx"),
    join(CARDS, "loading.tsx"),
    join(CARDS, "[cardId]", "loading.tsx"),
    join(CARDS, "[cardId]", "fatura", "loading.tsx"),
  ])("has no route-level loading fallback around the invoice: %s", (file) => {
    expect(existsSync(file)).toBe(false);
  });

  it("reads the invoice before answering and streams no part of it", () => {
    const page = readFileSync(join(CARDS, "[cardId]", "fatura", "page.tsx"), "utf8");
    expect(page).not.toContain("<Suspense");
    const read = page.indexOf("await orSessionEnded(");
    const nav = page.indexOf("<InvoiceMonthNav");
    const screen = page.indexOf("<InvoiceScreen");
    expect(read).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(read);
    expect(screen).toBeGreaterThan(nav);
  });

  it("keeps the cards list's skeleton in its own Suspense, inside R10", () => {
    const page = readFileSync(join(CARDS, "page.tsx"), "utf8");
    expect(page).toContain("<Suspense fallback={<CardsLoading />}>");
  });
});
