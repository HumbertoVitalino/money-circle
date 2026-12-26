import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildInvitationMessage } from "@/organizers/infrastructure/invitation-mailer";
import { BRAND_COLORS } from "./brand-colors";

// Intent 261214, U5 (FR10.1, FR10.2, FR13.1, FR13.2, NFR1): the Auth email templates in
// supabase/templates/, sent by Supabase and applied to each environment by
// scripts/apply-auth-config.mjs. They share the design of the invitation (sand, a paper card, an
// apricot button with dark text, the logo of the site), with every colour from the palette and
// every style inline, and the links that sign-in and the new password depend on stay exactly as
// they were.
const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

const TEMPLATES = {
  confirmation: {
    file: "supabase/templates/confirmation.html",
    link: "{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email",
    subject: "Confirme seu email no Orçabeto",
    button: "Confirmar email",
  },
  recovery: {
    file: "supabase/templates/recovery.html",
    link: "{{ .SiteURL }}/auth/recuperar?token_hash={{ .TokenHash }}",
    subject: "Crie uma nova senha no Orçabeto",
    button: "Criar nova senha",
  },
} as const;

const KNOWN: string[] = Object.values(BRAND_COLORS);
const HEX = /#[0-9a-f]{3,8}\b/gi;

/** The text of a template without its tags and with its whitespace folded, as a reader sees it. */
const visibleText = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The colours of an email, folded to lower case, without repeats. */
const colours = (html: string) =>
  [...new Set((html.match(HEX) ?? []).map((hex) => hex.toLowerCase()))].sort();

describe.each(Object.entries(TEMPLATES))("the Auth template %s", (_, template) => {
  const html = read(template.file);

  it("keeps the link of today, character by character (FR13.2)", () => {
    const links = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
    expect(links).toEqual([template.link]);
  });

  it("shows the logo of the site, with a description (FR10.1, NFR5)", () => {
    const logo = /<img\b[^>]*>/.exec(html)?.[0] ?? "";
    expect(logo).toContain('src="{{ .SiteURL }}/email/logo.png"');
    expect(logo).toContain('alt="Orçabeto"');
    expect(logo).toContain('width="180"');
    expect(logo).toContain('height="48"');
    expect(html.match(/<img\b/g)).toHaveLength(1);
  });

  it("uses only colours of the palette, all of them in inline styles (FR10.2, NFR1)", () => {
    expect(colours(html).filter((hex) => !KNOWN.includes(hex))).toEqual([]);
    expect(html).not.toMatch(/rgba?\(|hsla?\(|bgcolor=|\scolor=/i);
    const outsideStyles = html.replace(/style="[^"]*"/g, "");
    expect(outsideStyles.match(HEX)).toBeNull();
    // Sand around, a paper card, an apricot button with dark text.
    expect(html).toMatch(new RegExp(`<body style="[^"]*background: ${BRAND_COLORS["sand-200"]}`));
    expect(html).toContain(`background: ${BRAND_COLORS["paper-0"]}`);
    const button = /<a\b[^>]*style="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(button).toContain(`background: ${BRAND_COLORS["apricot-500"]}`);
    expect(button).toContain(`color: ${BRAND_COLORS["ink-900"]}`);
  });

  it("loads no font from outside and says it is in Portuguese (FR10.2)", () => {
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).not.toMatch(/<style|<link|<script|@import|@font-face|url\(/i);
    expect(html).not.toMatch(/Shantell|Atkinson|fonts\.googleapis/i);
    expect(html).toMatch(/font-family:\s*-apple-system,/);
  });

  it("names the action on the button and tells who did not ask that the email can be ignored", () => {
    expect(visibleText(html)).toContain(template.button);
    expect(visibleText(html)).toMatch(/Se você não .+, pode ignorar este email/);
  });

  it("keeps the subject the environments receive (supabase/config.jsonc)", () => {
    const config = read("supabase/config.jsonc");
    const entry = new RegExp(
      `"subject": "${template.subject}",\\s*"content_path": "\\./${template.file.replaceAll(".", "\\.")}"`,
    );
    expect(config).toMatch(entry);
    expect(read("scripts/apply-auth-config.mjs")).toContain(`"${template.subject}"`);
  });
});

describe("the email to create a new password (FR13.2)", () => {
  const text = visibleText(read(TEMPLATES.recovery.file));

  it("keeps the instructions that matter: «Continuar», 1 hour and a single use", () => {
    expect(text).toContain('na página que abrir, toque em "Continuar"');
    expect(text).toContain("O link vale por 1 hora");
    expect(text).toContain("só pode ser usado uma vez");
    expect(text).toContain("sua senha continua a mesma");
  });
});

describe("the three emails (FR10.1)", () => {
  it("share one palette: the invitation and both Auth templates", () => {
    const invitation = buildInvitationMessage(
      { to: "x", inviterName: "Ana", organizerName: "Casa", link: "https://app.local/convite/x" },
      "x",
    ).html;
    const expected = colours(invitation);
    expect(expected).toEqual(
      [
        BRAND_COLORS["sand-200"],
        BRAND_COLORS["paper-0"],
        BRAND_COLORS["ink-900"],
        BRAND_COLORS["ink-600"],
        BRAND_COLORS["apricot-500"],
      ].sort(),
    );
    for (const template of Object.values(TEMPLATES)) {
      expect(colours(read(template.file)), template.file).toEqual(expected);
    }
  });
});
