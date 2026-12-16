// Work 261209-usability-quick-wins (FR2.1 to FR2.3): the destinations of the bottom bar.
import { describe, expect, it } from "vitest";
import { currentDestinationOf, DESTINATIONS, showsBottomNav } from "./destinations";

describe("bottom navigation destinations (FR2)", () => {
  it("lists Painel, Lançamentos, Cartões and Perfil with their addresses (FR2.1)", () => {
    expect(DESTINATIONS.map((d) => [d.label, d.href])).toEqual([
      ["Painel", "/painel"],
      ["Lançamentos", "/inicio"],
      ["Cartões", "/cartoes"],
      ["Perfil", "/perfil"],
    ]);
  });

  it.each([
    ["/painel", "painel"],
    ["/painel/gastos", "painel"],
    // Intent 261206, U6: Investimentos belongs to the panel.
    ["/investimentos", "painel"],
    // Intent 261206, U7: VR/VA too.
    ["/vr-va", "painel"],
    ["/inicio", "lancamentos"],
    ["/resumo", "lancamentos"],
    ["/divisao", "lancamentos"],
    ["/membros", "lancamentos"],
    ["/cartoes", "cartoes"],
    ["/cartoes/00000000-0000-4000-8000-0000000000cc/fatura", "cartoes"],
    ["/perfil", "perfil"],
    ["/perfil/rendimentos", "perfil"],
  ])("marks %s as %s (FR2.2)", (pathname, destination) => {
    expect(currentDestinationOf(pathname)).toBe(destination);
  });

  it.each(["/pendencias", "/painelx", "/", "/lancamentos/abc"])("marks nothing on %s", (path) => {
    expect(currentDestinationOf(path)).toBeNull();
  });

  it("hides the bar on the detail of a transaction only (FR2.3)", () => {
    expect(showsBottomNav("/lancamentos/00000000-0000-4000-8000-000000000001")).toBe(false);
    expect(showsBottomNav("/lancamentos")).toBe(false);
    expect(showsBottomNav("/inicio")).toBe(true);
    expect(showsBottomNav("/pendencias")).toBe(true);
  });
});
