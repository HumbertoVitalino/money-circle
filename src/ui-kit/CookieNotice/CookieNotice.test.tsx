// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COOKIE_CONSENT_COOKIE, needsNotice } from "@/account/domain/cookie-consent";
import { consentCookieString, COOKIE_NOTICE_OFFSET_PROPERTY, CookieNotice } from "./CookieNotice";

function clearCookies() {
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0]?.trim();
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`;
  }
}

function consentValue(): string | undefined {
  return document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE_CONSENT_COOKIE}=`))
    ?.slice(COOKIE_CONSENT_COOKIE.length + 1);
}

beforeEach(clearCookies);
afterEach(() => {
  clearCookies();
  document.body.style.removeProperty(COOKIE_NOTICE_OFFSET_PROPERTY);
});

describe("CookieNotice (intent 261211)", () => {
  it("shows a named band with the short text, the summary by category and the #cookies link (FR5.2)", () => {
    render(<CookieNotice />);
    const region = screen.getByRole("region", { name: "Aviso de cookies" });
    expect(region).toHaveTextContent("O Orçabeto usa só cookies necessários");
    expect(screen.getByTestId("cookie-notice-categories")).toHaveTextContent(
      "Necessários: sessão de login, dados da sessão, tema escolhido, código de convite e esta escolha.",
    );
    expect(screen.getByRole("link", { name: /^Saiba mais/ })).toHaveAttribute(
      "href",
      "/politica-de-privacidade#cookies",
    );
    // Not a modal: no dialog, nothing hidden from the screen reader behind it.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(region).not.toHaveAttribute("aria-modal");
  });

  it("records cookie_consent=2026-12-v1:necessary on Aceitar and disappears (FR5.3)", async () => {
    render(<CookieNotice />);
    expect(consentValue()).toBeUndefined();
    await userEvent.click(screen.getByTestId("cookie-accept"));
    expect(consentValue()).toBe("2026-12-v1:necessary");
    expect(needsNotice(consentValue())).toBe(false);
    expect(screen.queryByTestId("cookie-notice")).not.toBeInTheDocument();
  });

  it("is reachable by the keyboard, with an accessible name, and accepts with Enter (FR5.5)", async () => {
    render(<CookieNotice />);
    const accept = screen.getByRole("button", { name: "Aceitar" });
    await userEvent.tab();
    await userEvent.tab();
    expect(accept).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(consentValue()).toBe("2026-12-v1:necessary");
    expect(screen.queryByRole("region", { name: "Aviso de cookies" })).not.toBeInTheDocument();
  });

  it("publishes its height for the elements at the foot of the page and removes it once closed (FR5.5)", async () => {
    render(<CookieNotice />);
    expect(document.body.style.getPropertyValue(COOKIE_NOTICE_OFFSET_PROPERTY)).toMatch(/^\d+px$/);
    await userEvent.click(screen.getByTestId("cookie-accept"));
    expect(document.body.style.getPropertyValue(COOKIE_NOTICE_OFFSET_PROPERTY)).toBe("");
  });

  it("is a card of the new identity on its named layer, between the bar and the (+) (intent 261214, U3)", () => {
    render(<CookieNotice />);
    const region = screen.getByRole("region", { name: "Aviso de cookies" });
    expect(region).toHaveClass("rounded-t-card", "bg-card", "z-(--layer-cookie-notice)");
    expect(region.className).not.toMatch(/\bz-\d/);
    expect(screen.getByTestId("cookie-notice-more")).toHaveClass("text-accent-ink");
  });

  it("writes the whole-site, one-year, Lax cookie, Secure only over https", () => {
    expect(consentCookieString(true)).toBe(
      "cookie_consent=2026-12-v1:necessary; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
    );
    expect(consentCookieString(false)).toBe(
      "cookie_consent=2026-12-v1:necessary; Path=/; Max-Age=31536000; SameSite=Lax",
    );
  });
});
