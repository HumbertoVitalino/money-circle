import { afterEach, describe, expect, it, vi } from "vitest";
import { sitemapFor } from "./_landing/public-routes";
import sitemap from "./sitemap";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sitemap.xml (intent 261211, FR4.4)", () => {
  it("lists the five public pages on the given origin", () => {
    const entries = sitemapFor(new URL("https://orcabeto.com.br"));
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://orcabeto.com.br/",
      "https://orcabeto.com.br/entrar",
      "https://orcabeto.com.br/criar-conta",
      "https://orcabeto.com.br/termos-de-uso",
      "https://orcabeto.com.br/politica-de-privacidade",
    ]);
    expect(entries[0]?.priority).toBe(1);
  });

  it("never lists an app screen", () => {
    const urls = sitemapFor(new URL("https://orcabeto.com.br")).map((entry) => entry.url);
    for (const url of urls) {
      expect(url).not.toMatch(/\/(painel|perfil|divisao|cartoes|api)/);
    }
  });

  it("is empty when APP_ORIGIN is missing, rather than inventing an address", () => {
    expect(sitemapFor(undefined)).toEqual([]);
  });

  it("uses APP_ORIGIN of the environment in the route, without its path", () => {
    vi.stubEnv("APP_ORIGIN", "https://orcabeto-homologacao.vercel.app/painel");
    expect(sitemap()[1]?.url).toBe("https://orcabeto-homologacao.vercel.app/entrar");
    vi.stubEnv("APP_ORIGIN", "");
    expect(sitemap()).toEqual([]);
  });
});
