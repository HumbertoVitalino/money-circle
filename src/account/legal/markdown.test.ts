import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS } from "./catalog";
import { headingId, parseInline, parseLegalMarkdown } from "./markdown";
import { readLegalDocument } from "./read-document";

describe("legal Markdown subset", () => {
  it("reads headings, paragraphs joined across lines and wrapped list items", () => {
    const blocks = parseLegalMarkdown(
      [
        "# Título",
        "",
        "Primeira linha",
        "segunda linha.",
        "",
        "## Seção",
        "",
        "- **Conta:** o seu email",
        "  e o nome.",
        "- Outro item.",
        "",
        "Fim.",
      ].join("\n"),
    );
    expect(blocks).toEqual([
      { type: "h1", text: "Título" },
      { type: "p", content: [{ text: "Primeira linha segunda linha.", strong: false }] },
      { type: "h2", text: "Seção", id: "secao" },
      {
        type: "ul",
        items: [
          [
            { text: "Conta:", strong: true },
            { text: " o seu email e o nome.", strong: false },
          ],
          [{ text: "Outro item.", strong: false }],
        ],
      },
      { type: "p", content: [{ text: "Fim.", strong: false }] },
    ]);
  });

  it("keeps an unmatched ** as text", () => {
    expect(parseInline("a **b** c **d")).toEqual([
      { text: "a ", strong: false },
      { text: "b", strong: true },
      { text: " c **d", strong: false },
    ]);
  });

  it("never turns HTML into markup: it stays as text", () => {
    const blocks = parseLegalMarkdown("<script>alert(1)</script>");
    expect(blocks).toEqual([
      { type: "p", content: [{ text: "<script>alert(1)</script>", strong: false }] },
    ]);
  });

  it("handles Windows line endings and an empty text", () => {
    expect(parseLegalMarkdown("# A\r\n\r\nB")).toEqual([
      { type: "h1", text: "A" },
      { type: "p", content: [{ text: "B", strong: false }] },
    ]);
    expect(parseLegalMarkdown("")).toEqual([]);
  });

  // Intent 261211 (FR6.3): the cookie notice links to /politica-de-privacidade#cookies.
  it("gives every section an anchor: ## Cookies is #cookies", () => {
    expect(parseLegalMarkdown("# Política\n\n## Cookies")).toEqual([
      { type: "h1", text: "Política" },
      { type: "h2", text: "Cookies", id: "cookies" },
    ]);
  });

  it("builds the anchor without accents, punctuation or spaces", () => {
    expect(headingId("O que mudou nesta versão")).toBe("o-que-mudou-nesta-versao");
    expect(headingId("Quem vê o quê dentro do Orçabeto")).toBe("quem-ve-o-que-dentro-do-orcabeto");
    expect(headingId("  Para quê?  ")).toBe("para-que");
  });

  it("keeps repeated anchors distinct and leaves a heading with no letters without one", () => {
    const blocks = parseLegalMarkdown("## Cookies\n\n## Cookies\n\n## ???");
    expect(blocks).toEqual([
      { type: "h2", text: "Cookies", id: "cookies" },
      { type: "h2", text: "Cookies", id: "cookies-2" },
      { type: "h2", text: "???" },
    ]);
  });

  it("parses every published text, starting with its title", async () => {
    for (const entry of LEGAL_DOCUMENTS) {
      const blocks = parseLegalMarkdown(await readLegalDocument(entry.kind, entry.version));
      expect(blocks[0]?.type).toBe("h1");
      expect(blocks.some((b) => b.type === "ul")).toBe(true);
    }
  });
});
