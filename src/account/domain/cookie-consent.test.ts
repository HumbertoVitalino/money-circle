import { describe, expect, it } from "vitest";
import {
  COOKIE_CATALOG,
  COOKIE_CATEGORY_LABELS,
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_MAX_AGE,
  COOKIE_NOTICE_VERSION,
  type CookieCategory,
  cookieSummaryByCategory,
  isCategoryAllowed,
  needsNotice,
  parseConsent,
  serializeConsent,
} from "./cookie-consent";

// A category that does not exist yet (e.g. a future visit measurement, FR5.4).
const FUTURE_CATEGORY = "analytics" as unknown as CookieCategory;

describe("cookie consent value (FR5.3)", () => {
  it("round-trips the version and the categories", () => {
    const value = serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"]);
    expect(value).toBe("2026-12-v1:necessary");
    expect(parseConsent(value)).toEqual({ version: "2026-12-v1", categories: ["necessary"] });
  });

  it("drops repeated categories when writing and reading", () => {
    expect(serializeConsent("2026-12-v1", ["necessary", "necessary"])).toBe("2026-12-v1:necessary");
    expect(parseConsent("2026-12-v1:necessary,necessary")?.categories).toEqual(["necessary"]);
  });

  it("refuses to write a version that would break the format", () => {
    expect(() => serializeConsent("2026:12", ["necessary"])).toThrow();
    expect(() => serializeConsent("", ["necessary"])).toThrow();
  });

  it("reads a malformed value as no choice", () => {
    for (const value of [
      undefined,
      null,
      "",
      "necessary",
      ":necessary",
      "2026-12-v1:",
      "2026-12-v1:necessary,analytics",
      "2026 12:necessary",
    ]) {
      expect(parseConsent(value)).toBeNull();
    }
  });
});

describe("whether the notice shows (FR5.1, FR5.3)", () => {
  it("shows when there is no choice yet", () => {
    expect(needsNotice(undefined)).toBe(true);
    expect(needsNotice(null)).toBe(true);
  });

  it("shows when the cookie is invalid", () => {
    expect(needsNotice("yes")).toBe(true);
  });

  it("shows again when the choice answered an older version of the notice", () => {
    expect(needsNotice("2026-11-v1:necessary")).toBe(true);
    expect(needsNotice("2026-12-v1:necessary", "2027-01-v2")).toBe(true);
  });

  it("does not show once the current version was accepted", () => {
    expect(needsNotice(serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"]))).toBe(false);
  });
});

describe("cookies by category (FR5.4)", () => {
  it("always allows the necessary cookies, even with no choice", () => {
    expect(isCategoryAllowed(undefined, "necessary")).toBe(true);
    expect(isCategoryAllowed("garbage", "necessary")).toBe(true);
  });

  it("does not allow a category that was not accepted", () => {
    expect(isCategoryAllowed(undefined, FUTURE_CATEGORY)).toBe(false);
    expect(isCategoryAllowed("2026-12-v1:necessary", FUTURE_CATEGORY)).toBe(false);
  });
});

describe("cookie catalog (FR5.2, FR6.1)", () => {
  it("describes every cookie with name, purpose, category and duration", () => {
    expect(COOKIE_CATALOG.length).toBeGreaterThanOrEqual(5);
    for (const entry of COOKIE_CATALOG) {
      expect(entry.name.trim()).not.toBe("");
      expect(entry.label.trim()).not.toBe("");
      expect(entry.purpose.trim()).not.toBe("");
      expect(entry.duration.trim()).not.toBe("");
      expect(COOKIE_CATEGORY_LABELS[entry.category]).toBe("Necessários");
    }
  });

  it("lists the session, theme, invitation and consent cookies", () => {
    const names = COOKIE_CATALOG.map((entry) => entry.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "sb-<projeto>-auth-token",
        "session_meta",
        "theme",
        "invite_code",
        COOKIE_CONSENT_COOKIE,
      ]),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it("summarises the cookies by category for the notice, leaving out empty categories", () => {
    expect(cookieSummaryByCategory()).toEqual([
      {
        category: "necessary",
        label: "Necessários",
        cookies: [
          "sessão de login",
          "dados da sessão",
          "tema escolhido",
          "código de convite",
          "esta escolha",
        ],
      },
    ]);
    expect(cookieSummaryByCategory([])).toEqual([]);
  });

  it("keeps the consent for one year", () => {
    expect(COOKIE_CONSENT_MAX_AGE).toBe(365 * 24 * 60 * 60);
  });
});
