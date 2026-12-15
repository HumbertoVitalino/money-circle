// Intent 261214, U2 (FR5.2, FR5.5, FR5.6, FR13.1): the texts of the landing page. The buttons keep
// their labels and routes, the published commitments stay, each feature has an icon of the brand,
// the simulator's amounts are integer cents, and no text brings back the colours, the fonts or the
// tone the brand left behind, nor the name of the kitten.
import { describe, expect, it } from "vitest";
import { FIXED_COLOR, hasCatName, hasOldIdentity, OLD_FONTS } from "@/ui-kit/brand/brand-scan";
import { ICON_NAMES } from "@/ui-kit/Icon/icon-paths";
import * as content from "./landing-content";
import {
  LANDING_CTA,
  LANDING_FEATURES,
  LANDING_HERO,
  LANDING_LINKS,
  LANDING_META,
  LANDING_ROUTES,
  LANDING_SCREEN_ALT,
  LANDING_SIMULATOR,
  LANDING_SPLIT_BAND,
} from "./landing-content";
import { PUBLIC_PAGES } from "./public-routes";

/** Every text of the module, functions called with a sample amount. */
function textsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function")
    return [String((value as (amount: string) => string)("R$ 1,00"))];
  if (Array.isArray(value)) return value.flatMap(textsOf);
  if (value && typeof value === "object") return Object.values(value).flatMap(textsOf);
  return [];
}

const ALL_TEXTS = textsOf(content);

describe("landing-content (intent 261214, U2)", () => {
  it("keeps the labels of the buttons and of the legal links (FR5.5, FR5.6)", () => {
    // FR5.6: the words of "Criar conta grátis" with their space, in the one text both places use.
    expect(LANDING_CTA.signup).toBe("Criar conta grátis");
    expect(LANDING_CTA.signup.split(" ")).toEqual(["Criar", "conta", "grátis"]);
    expect(LANDING_CTA.signin).toBe("Entrar");
    expect(LANDING_LINKS).toEqual({
      privacy: "Política de privacidade",
      terms: "Termos de uso",
      signup: "Criar conta",
      signin: "Entrar",
    });
  });

  it("keeps the routes of the buttons and links, all of them public pages (FR5.5)", () => {
    expect(LANDING_ROUTES).toEqual({
      home: "/",
      signup: "/criar-conta",
      signin: "/entrar",
      privacy: "/politica-de-privacidade",
      terms: "/termos-de-uso",
    });
    for (const route of Object.values(LANDING_ROUTES)) {
      expect(PUBLIC_PAGES).toContain(route);
    }
  });

  it("says the broad message and keeps the published commitments (FR5.2, FR5.5)", () => {
    expect(LANDING_HERO.titleLines.join(" ")).toBe("Seu dinheiro em ordem. Sozinho ou junto.");
    expect(LANDING_META.headline).toBe(LANDING_HERO.titleLines.join(" "));
    expect(LANDING_HERO.guarantees).toEqual([
      "Grátis durante o lançamento",
      "Dados guardados no Brasil",
    ]);
    expect(LANDING_CTA.microcopy).toBe("Grátis durante o lançamento. Sem cartão de crédito.");
    // The split by income is still said in the title of the page, in its description and in the
    // band right below the opening.
    expect(LANDING_META.title).toBe("Orçabeto · Seu dinheiro em ordem. Sozinho ou junto.");
    expect(LANDING_META.description).toContain("dividam as contas pela renda de cada um");
    expect(LANDING_SPLIT_BAND.title).toBe("As contas da casa, divididas do jeito justo.");
    expect(LANDING_SPLIT_BAND.exampleLabel).toBe("Exemplo");
  });

  it("gives each of the three features an icon of the brand and a described screenshot (FR5.1)", () => {
    expect(LANDING_FEATURES.map((item) => [item.feature, item.icon])).toEqual([
      ["registro-rapido", "plus"],
      ["divisao-pela-renda", "income"],
      ["cartoes-compartilhados", "cards"],
    ]);
    for (const item of LANDING_FEATURES) {
      expect(ICON_NAMES).toContain(item.icon);
      expect(item.title.length).toBeGreaterThan(5);
      expect(item.text.length).toBeGreaterThan(40);
      expect(LANDING_SCREEN_ALT[item.screen].length).toBeGreaterThan(20);
    }
  });

  it("starts the simulator with fictitious amounts in integer cents", () => {
    for (const field of LANDING_SIMULATOR.fields) {
      expect(Number.isSafeInteger(field.initialCents), field.id).toBe(true);
      expect(field.initialCents).toBeGreaterThan(0);
    }
  });

  it("has no colour, font or palette of the previous identities in any text (FR1.3, FR2.1)", () => {
    expect(ALL_TEXTS.length).toBeGreaterThan(50);
    expect(ALL_TEXTS.filter((text) => FIXED_COLOR.test(text))).toEqual([]);
    expect(ALL_TEXTS.filter((text) => hasOldIdentity(text))).toEqual([]);
    expect(ALL_TEXTS.filter((text) => OLD_FONTS.test(text))).toEqual([]);
  });

  it("never names the kitten and makes no cat pun; the old opening is gone (FR3.2, FR13.1)", () => {
    expect(ALL_TEXTS.filter((text) => hasCatName(text))).toEqual([]);
    // Q5 A: warm with a smile, without cat puns.
    const pun = /miau|ronron|felin|bigode|patinha|gatíssim/i;
    expect(ALL_TEXTS.filter((text) => pun.test(text))).toEqual([]);
    // The kitten is described only in a generic way, and only where an image needs it.
    expect(ALL_TEXTS.filter((text) => /\bgat(?:a|o|inh)/i.test(text))).toEqual([
      LANDING_META.ogImageAlt,
    ]);
    expect(LANDING_META.ogImageAlt).toContain("gatinha da marca");
    expect(ALL_TEXTS.some((text) => text.includes("nem sempre é"))).toBe(false);
  });

  it("says every free promise as free during the launch (intent 261213, FR5.1)", () => {
    for (const text of ALL_TEXTS.filter((item) => /grátis/i.test(item))) {
      expect(text, text).toMatch(/Criar conta grátis|Grátis durante o lançamento/);
    }
  });
});
