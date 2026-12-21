import { afterEach, describe, expect, it, vi } from "vitest";
import { BRAND_COLORS } from "@/ui-kit/brand/brand-colors";
import {
  buildInvitationMessage,
  createInvitationMailer,
  emailLogoAddress,
  type MailMessage,
  type MailTransport,
  smtpErrorType,
  smtpSettingsFromEnv,
} from "./invitation-mailer";

// NFR9.13, NFR13.10, NFR7.7: the SMTP adapter with a fake transport.
const SETTINGS = {
  host: "smtp.local",
  port: 587,
  user: "",
  password: "",
  from: "convites@x.local",
};
const EMAIL = {
  to: "beto@exemplo.com",
  inviterName: "Rafa",
  organizerName: "Casa",
  link: "https://app.local/convite/abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ",
};

function fakeTransport(behaviour: (message: MailMessage) => Promise<unknown>) {
  const sent: MailMessage[] = [];
  const transport: MailTransport = {
    async sendMail(message) {
      sent.push(message);
      return behaviour(message);
    },
    verify: vi.fn(async () => true),
  };
  return { sent, transport };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("invitation mailer", () => {
  it("sends the invitation with only the inviter, the organizer and the link (NFR7.7)", async () => {
    const fake = fakeTransport(async () => ({ messageId: "1" }));
    const mailer = createInvitationMailer({ settings: SETTINGS, transport: fake.transport });
    expect(await mailer.send(EMAIL)).toEqual({ ok: true });
    const [message] = fake.sent;
    expect(message?.to).toBe("beto@exemplo.com");
    expect(message?.from).toEqual({ name: "Orçabeto", address: "convites@x.local" });
    expect(message?.subject).toBe("Rafa convidou você para Casa no Orçabeto");
    expect(message?.text).toContain(EMAIL.link);
    expect(message?.html).toContain(`href="${EMAIL.link}"`);
    // No amount, no other email than the recipient's own address in the envelope.
    expect(`${message?.text}${message?.html}`).not.toMatch(/R\$|@/);
  });

  it("paints the email with the colours of the brand (intent 261214, FR1.3, NFR1)", () => {
    const { html } = buildInvitationMessage(EMAIL, "convites@x.local");
    const button = /<a [^>]*style="([^"]*)"/.exec(html)?.[1] ?? "";
    expect(button).toContain(`background:${BRAND_COLORS["apricot-500"]}`);
    expect(button).toContain(`color:${BRAND_COLORS["ink-900"]}`);
    // U5 (FR10.1): sand around, a paper card.
    expect(html).toContain(
      `<body style="margin:0;padding:0;background:${BRAND_COLORS["sand-200"]}"`,
    );
    expect(html).toContain(`background:${BRAND_COLORS["paper-0"]};border-radius:16px`);
    const known: string[] = Object.values(BRAND_COLORS);
    const used = html.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    expect(used.length).toBeGreaterThan(3);
    expect(used.filter((color) => !known.includes(color))).toEqual([]);
    expect(html).not.toMatch(/rgba?\(|hsla?\(/);
    expect(html).not.toContain("undefined");
  });

  it("is built for mail clients: inline styles, no style sheet and no font from outside (FR10.2)", () => {
    const { html } = buildInvitationMessage(EMAIL, "convites@x.local");
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<table role="presentation"');
    expect(html).not.toMatch(/<style|<link|@import|@font-face|url\(|<script/i);
    expect(html).not.toMatch(/Shantell|Atkinson|fonts\.googleapis/i);
    expect(html).toContain("font-family:-apple-system,");
    // Every element that shows text or a shape carries its own style.
    for (const tag of ["h1", "p", "a", "td"]) {
      const bare = html.match(new RegExp(`<${tag}(?:\\s(?![^>]*style=)[^>]*)?>`, "g")) ?? [];
      expect(bare, tag).toEqual([]);
    }
  });

  it("shows the logo of the site the link points to, with a description (FR10.1, NFR5)", () => {
    const { html } = buildInvitationMessage(EMAIL, "convites@x.local");
    const logo = /<img [^>]*>/.exec(html)?.[0] ?? "";
    expect(logo).toContain('src="https://app.local/email/logo.png"');
    expect(logo).toContain('alt="Orçabeto"');
    expect(logo).toContain('width="180"');
    expect(logo).toContain('height="48"');
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(emailLogoAddress("https://orcabeto-homologacao.vercel.app/convite/x")).toBe(
      "https://orcabeto-homologacao.vercel.app/email/logo.png",
    );
  });

  it("writes the name in text when the link has no origin to take the logo from", () => {
    expect(emailLogoAddress("/convite/abc")).toBeNull();
    expect(emailLogoAddress("javascript:alert(1)")).toBeNull();
    const { html } = buildInvitationMessage({ ...EMAIL, link: "/convite/abc" }, "x");
    expect(html).not.toContain("<img");
    expect(html).toMatch(/<p [^>]*>orçabeto<\/p>/);
  });

  it("says the invitation in the new tone, in the HTML and in the plain text (FR13.1)", () => {
    const { html, text, subject } = buildInvitationMessage(EMAIL, "convites@x.local");
    // The subject does not change, so filters and earlier checks still hold.
    expect(subject).toBe("Rafa convidou você para Casa no Orçabeto");
    for (const body of [html, text]) {
      expect(body).toContain("Você recebeu um convite");
      expect(body).toContain(
        "Rafa chamou você para organizar as contas de Casa junto no Orçabeto.",
      );
      expect(body).toContain(
        "Se você não esperava este email, pode ignorar. O convite vale por 7 dias.",
      );
    }
    expect(html).toContain(">Aceitar convite</a>");
    expect(text).toContain(`Para aceitar, abra este link: ${EMAIL.link}`);
    expect(text).not.toMatch(/<[a-z]/i);
  });

  it("says what Orçabeto is, that an account is needed and with which email (261220, FR4.6)", () => {
    const { html, text } = buildInvitationMessage(EMAIL, "convites@x.local");
    for (const body of [html, text]) {
      expect(body).toContain("O Orçabeto é um app para cuidar do dinheiro em conjunto");
      expect(body).toContain("entre com este mesmo email");
      expect(body).toContain("Se você ainda não tem conta, crie uma com ele");
      // The address is still only in the envelope (NFR7.7).
      expect(body).not.toContain("@");
    }
  });

  it("calls an inviter without a name «Alguém»", () => {
    const { html, text, subject } = buildInvitationMessage(
      { ...EMAIL, inviterName: "   " },
      "convites@x.local",
    );
    expect(subject).toBe("Alguém convidou você para Casa no Orçabeto");
    expect(html).toContain("Alguém chamou você");
    expect(text).toContain("Alguém chamou você");
  });

  it("escapes the names in the HTML body and in the title", () => {
    const message = buildInvitationMessage(
      { ...EMAIL, inviterName: "<b>Rafa</b>", organizerName: 'Casa "&" praia' },
      "convites@x.local",
    );
    expect(message.html).toContain("&lt;b&gt;Rafa&lt;/b&gt;");
    expect(message.html).toContain("Casa &quot;&amp;&quot; praia");
    expect(message.html).not.toContain("<b>Rafa</b>");
    const title = /<title>([^<]*)<\/title>/.exec(message.html)?.[1] ?? "";
    expect(title).toBe(
      "&lt;b&gt;Rafa&lt;/b&gt; convidou você para Casa &quot;&amp;&quot; praia no Orçabeto",
    );
  });

  it("answers the kind of a provider failure, never an exception (BR10.7)", async () => {
    for (const [error, kind] of [
      [Object.assign(new Error("Invalid login: beto@exemplo.com"), { code: "EAUTH" }), "SmtpAuth"],
      [Object.assign(new Error("Mailbox full"), { responseCode: 552 }), "SmtpRejected"],
      [Object.assign(new Error("No recipients"), { code: "EENVELOPE" }), "SmtpRejected"],
      [Object.assign(new Error("Greeting never received"), { code: "ETIMEDOUT" }), "SmtpTimeout"],
      [
        Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNECTION" }),
        "SmtpUnavailable",
      ],
    ] as const) {
      const fake = fakeTransport(async () => {
        throw error;
      });
      const mailer = createInvitationMailer({ settings: SETTINGS, transport: fake.transport });
      expect(await mailer.send(EMAIL)).toEqual({ ok: false, errorType: kind });
    }
    expect(smtpErrorType("text")).toBe("SmtpUnavailable");
  });

  it("gives up after 5 s when the provider does not answer (NFR9.13)", async () => {
    vi.useFakeTimers();
    const fake = fakeTransport(() => new Promise(() => {}));
    const mailer = createInvitationMailer({ settings: SETTINGS, transport: fake.transport });
    const answer = mailer.send(EMAIL);
    await vi.advanceTimersByTimeAsync(4_999);
    let settled = false;
    void answer.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await answer).toEqual({ ok: false, errorType: "SmtpTimeout" });
  });

  it("answers SmtpNotConfigured without the SMTP variables, and verifies without sending", async () => {
    const unconfigured = createInvitationMailer({ settings: null });
    expect(await unconfigured.send(EMAIL)).toEqual({ ok: false, errorType: "SmtpNotConfigured" });
    expect(await unconfigured.verify()).toEqual({ ok: false, errorType: "SmtpNotConfigured" });

    const fake = fakeTransport(async () => ({}));
    const mailer = createInvitationMailer({ settings: SETTINGS, transport: fake.transport });
    expect(await mailer.verify()).toEqual({ ok: true });
    expect(fake.transport.verify).toHaveBeenCalledTimes(1);
    expect(fake.sent).toEqual([]);
  });

  it("reads the settings from the server environment", () => {
    expect(
      smtpSettingsFromEnv({
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "54325",
        SMTP_USER: "",
        SMTP_PASSWORD: "",
        INVITE_FROM: "convites@orcabeto.local",
      }),
    ).toEqual({
      host: "127.0.0.1",
      port: 54325,
      user: "",
      password: "",
      from: "convites@orcabeto.local",
    });
    expect(
      smtpSettingsFromEnv({ SMTP_HOST: "x", SMTP_PORT: "nope", INVITE_FROM: "a@b.c" }),
    ).toBeNull();
    expect(smtpSettingsFromEnv({})).toBeNull();
  });
});
