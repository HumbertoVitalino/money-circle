import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_PREFIXES, PUBLIC_PAGES, robotsFor } from "./_landing/public-routes";
import robots from "./robots";

const ORIGIN = new URL("https://orcabeto.com.br");

function rulesOf(result: ReturnType<typeof robotsFor>) {
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
  expect(rules).toHaveLength(1);
  return rules[0]!;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("robots.txt (intent 261211, FR4.4)", () => {
  it("lets production index the five public pages and points to the sitemap", () => {
    const result = robotsFor("production", ORIGIN);
    const rules = rulesOf(result);
    expect(rules.userAgent).toBe("*");
    expect(rules.allow).toEqual([
      "/",
      "/entrar",
      "/criar-conta",
      "/termos-de-uso",
      "/politica-de-privacidade",
    ]);
    expect(result.sitemap).toBe("https://orcabeto.com.br/sitemap.xml");
  });

  it("disallows the app's screens in production", () => {
    const disallow = rulesOf(robotsFor("production", ORIGIN)).disallow;
    for (const prefix of ["/painel", "/perfil", "/divisao", "/cartoes", "/api", "/convite"]) {
      expect(disallow).toContain(prefix);
    }
    // No public page is caught by an app prefix.
    for (const page of PUBLIC_PAGES.filter((p) => p !== "/")) {
      expect(APP_PREFIXES.some((prefix) => page.startsWith(prefix))).toBe(false);
    }
  });

  it("disallows the administrator's panel in production (intent 261213, FR3.2)", () => {
    const disallow = rulesOf(robotsFor("production", ORIGIN)).disallow;
    expect(disallow).toContain("/admin");
    expect(rulesOf(robotsFor("production", ORIGIN)).allow).not.toContain("/admin");
    // The panel stays out of the sitemap too.
    expect(PUBLIC_PAGES).not.toContain("/admin" as never);
  });

  it("asks homologação (preview), development and an unset environment to index nothing", () => {
    for (const env of ["preview", "development", undefined, "Production"]) {
      const result = robotsFor(env, ORIGIN);
      expect(rulesOf(result)).toEqual({ userAgent: "*", disallow: "/" });
      expect(result.sitemap).toBeUndefined();
    }
  });

  it("omits the sitemap in production when APP_ORIGIN is missing", () => {
    const result = robotsFor("production", undefined);
    expect(result.sitemap).toBeUndefined();
    expect(rulesOf(result).allow).toContain("/");
  });

  it("reads VERCEL_ENV and APP_ORIGIN of the environment in the route", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("APP_ORIGIN", "https://orcabeto-homologacao.vercel.app");
    expect(rulesOf(robots()).disallow).toBe("/");

    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("APP_ORIGIN", "https://orcabeto.com.br");
    expect(robots().sitemap).toBe("https://orcabeto.com.br/sitemap.xml");
  });
});
