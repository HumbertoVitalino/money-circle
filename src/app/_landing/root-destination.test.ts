import { afterEach, describe, expect, it, vi } from "vitest";
import type { Identity } from "@/platform/auth/identity";
import { rootDestination, siteOrigin } from "./root-destination";

const ANA: Identity = {
  personId: "7b0a4c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b",
  sessionId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  verifiedEmail: "ana@teste.local",
  displayName: "Ana",
};

describe("root address (intent 261211, FR1.1, FR1.2)", () => {
  it("shows the landing page to a visitor without a session", () => {
    expect(rootDestination(null)).toEqual({ kind: "landing" });
  });

  it("sends a person with a session to the panel, as before", () => {
    expect(rootDestination(ANA)).toEqual({ kind: "redirect", to: "/painel" });
  });

  it("sends a person without a display name to the panel too", () => {
    expect(rootDestination({ ...ANA, displayName: null })).toEqual({
      kind: "redirect",
      to: "/painel",
    });
  });
});

describe("site origin from APP_ORIGIN (FR4.3, FR4.4)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps only the origin of the configured address", () => {
    expect(siteOrigin("https://orcabeto-homologacao.vercel.app/entrar?x=1")?.toString()).toBe(
      "https://orcabeto-homologacao.vercel.app/",
    );
    expect(siteOrigin("http://localhost:3000")?.origin).toBe("http://localhost:3000");
  });

  it("is undefined when APP_ORIGIN is missing or empty", () => {
    expect(siteOrigin(undefined)).toBeUndefined();
    expect(siteOrigin("")).toBeUndefined();
  });

  it("never falls back to APP_ORIGIN of the environment (Build and Test loop-back 1)", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    expect(siteOrigin(undefined)).toBeUndefined();
    expect(siteOrigin("")).toBeUndefined();
    expect(siteOrigin(process.env.APP_ORIGIN)?.origin).toBe("http://localhost:3000");
  });

  it("is undefined for an invalid address or another scheme", () => {
    expect(siteOrigin("not a url")).toBeUndefined();
    expect(siteOrigin("javascript:alert(1)")).toBeUndefined();
    expect(siteOrigin("ftp://example.com")).toBeUndefined();
  });
});
