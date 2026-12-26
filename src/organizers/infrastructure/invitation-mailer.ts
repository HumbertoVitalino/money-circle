// Organizers infrastructure: the SMTP adapter of the invitation emails (tech-stack-decisions.md,
// NFR4.6, NFR9.13). The credentials exist only in the server environment (SMTP_HOST, SMTP_PORT,
// SMTP_USER, SMTP_PASSWORD, INVITE_FROM). Locally they point to the mail catcher of the local
// Supabase, so no email leaves the machine.
//
// Each sending has its own 5 s deadline and runs after the invitation was committed. A failure
// or a timeout is an answer, never an exception: the invitation stays and the screen offers
// "Reenviar" (BR10.7). Only the kind of SMTP error is reported, never an address (NFR13.10).
import { createTransport } from "nodemailer";
import { PRODUCT_SENTENCE } from "@/organizers/domain/invitation-share";
import { BRAND_COLORS } from "@/ui-kit/brand/brand-colors";

export const SEND_TIMEOUT_MS = 5_000;

export interface InvitationEmail {
  to: string;
  inviterName: string;
  organizerName: string;
  link: string;
}

/** Kinds of failure of the provider, for `errorType` of invitation.email_failed. */
export type SmtpErrorType =
  "SmtpTimeout" | "SmtpAuth" | "SmtpRejected" | "SmtpUnavailable" | "SmtpNotConfigured";

export type SendOutcome = { ok: true } | { ok: false; errorType: SmtpErrorType };

export interface InvitationMailer {
  send(email: InvitationEmail): Promise<SendOutcome>;
  /** Opens the connection and authenticates, without sending (the SMTP health check). */
  verify(): Promise<SendOutcome>;
}

export interface MailMessage {
  from: { name: string; address: string };
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** The part of a Nodemailer transporter this adapter uses (a fake one in the unit tests). */
export interface MailTransport {
  sendMail(message: MailMessage): Promise<unknown>;
  verify(): Promise<unknown>;
}

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
}

/** The SMTP settings of the environment, or null when they are not configured. */
export function smtpSettingsFromEnv(
  env: Record<string, string | undefined> = process.env,
): SmtpSettings | null {
  const host = env.SMTP_HOST?.trim() ?? "";
  const port = Number(env.SMTP_PORT);
  const from = env.INVITE_FROM?.trim() ?? "";
  if (!host || !Number.isInteger(port) || port < 1 || port > 65_535 || !from) return null;
  return { host, port, user: env.SMTP_USER ?? "", password: env.SMTP_PASSWORD ?? "", from };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * The font of the emails (FR10.2): the reading font of each system. No font is loaded from
 * anywhere; the hand-lettered Shantell Sans appears only inside the logo image.
 */
const EMAIL_FONT = "-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif";

/** The size the logo is shown at; the image itself is twice as large (src/app/email/logo.png). */
const LOGO_WIDTH = 180;
const LOGO_HEIGHT = 48;

/**
 * The address of the email logo, on the same origin as the invitation link (so the security policy
 * gains no origin, NFR5), or null when the link has no origin to take it from.
 */
export function emailLogoAddress(link: string): string | null {
  try {
    const { origin } = new URL(link);
    return origin.startsWith("http") ? `${origin}/email/logo.png` : null;
  } catch {
    return null;
  }
}

/** The signature at the top of the card: the logo image, or the name in text without an origin. */
function signature(link: string): string {
  const logo = emailLogoAddress(link);
  if (!logo) {
    return `<p style="margin:0 0 20px;font-family:${EMAIL_FONT};font-size:24px;line-height:28px;font-weight:700;color:${BRAND_COLORS["ink-900"]}">orçabeto</p>`;
  }
  return `<img src="${escapeHtml(logo)}" width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" alt="Orçabeto" style="display:block;width:${LOGO_WIDTH}px;height:${LOGO_HEIGHT}px;border:0;margin:0 0 20px">`;
}

/**
 * The invitation email (NFR7.7): only the inviter's name, the organizer's name and the link.
 * Nothing about amounts, members or anyone's email. Intent 261214, U5 (FR10.1, FR10.2, FR13.1):
 * built for mail clients, with a simple table and every style inline. The background is sand, the
 * card paper and the button apricot with dark text, as the Auth templates in supabase/templates/.
 * An email reads no CSS variable, so its colours come from brand-colors.ts (FR1.3). Intent 261220
 * (FR4.6): it also says what Orçabeto is, that an account is needed and that it has to be with this
 * same email; the address itself is still never written in the body.
 */
export function buildInvitationMessage(email: InvitationEmail, from: string): MailMessage {
  const inviter = email.inviterName.trim() || "Alguém";
  const subject = `${inviter} convidou você para ${email.organizerName} no Orçabeto`;
  const title = "Você recebeu um convite";
  const invitation = (who: string, organizer: string) =>
    `${who} chamou você para organizar as contas de ${organizer} junto no Orçabeto.`;
  const account =
    "Para aceitar, entre com este mesmo email. Se você ainda não tem conta, crie uma com ele: é rápido.";
  const notice = "Se você não esperava este email, pode ignorar. O convite vale por 7 dias.";
  const text = [
    title,
    "",
    invitation(inviter, email.organizerName),
    "",
    PRODUCT_SENTENCE,
    "",
    account,
    "",
    `Para aceitar, abra este link: ${email.link}`,
    "",
    notice,
  ].join("\n");
  const ink = BRAND_COLORS["ink-900"];
  const apricot = BRAND_COLORS["apricot-500"];
  const html = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:${BRAND_COLORS["sand-200"]}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND_COLORS["sand-200"]}">
      <tr>
        <td align="center" style="padding:32px 16px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:${BRAND_COLORS["paper-0"]};border-radius:16px">
            <tr>
              <td style="padding:28px;font-family:${EMAIL_FONT};font-size:16px;line-height:24px;color:${ink}">
                ${signature(email.link)}
                <h1 style="margin:0 0 12px;font-family:${EMAIL_FONT};font-size:22px;line-height:28px;font-weight:700;color:${ink}">${title}</h1>
                <p style="margin:0 0 12px;color:${ink}">${invitation(escapeHtml(inviter), escapeHtml(email.organizerName))}</p>
                <p style="margin:0 0 12px;color:${ink}">${PRODUCT_SENTENCE}</p>
                <p style="margin:0 0 24px;color:${ink}">${account}</p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="border-radius:999px;background:${apricot}">
                      <a href="${escapeHtml(email.link)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:${apricot};color:${ink};font-family:${EMAIL_FONT};font-size:16px;line-height:20px;font-weight:700;text-decoration:none">Aceitar convite</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:24px 0 0;font-size:13px;line-height:20px;color:${BRAND_COLORS["ink-600"]}">${notice}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  return { from: { name: "Orçabeto", address: from }, to: email.to, subject, text, html };
}

class SendTimeout extends Error {
  override readonly name = "SendTimeout";
}

/** The kind of a Nodemailer failure; never its message, which may carry an address. */
export function smtpErrorType(error: unknown): SmtpErrorType {
  if (error instanceof SendTimeout) return "SmtpTimeout";
  const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
  if (code === "ETIMEDOUT" || code === "ETIME") return "SmtpTimeout";
  if (code === "EAUTH" || responseCode === 535 || responseCode === 534) return "SmtpAuth";
  if (code === "EENVELOPE" || code === "EMESSAGE") return "SmtpRejected";
  if (typeof responseCode === "number" && responseCode >= 400) return "SmtpRejected";
  return "SmtpUnavailable";
}

async function withDeadline<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SendTimeout()), timeoutMs);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function nodemailerTransport(settings: SmtpSettings, timeoutMs: number): MailTransport {
  return createTransport({
    host: settings.host,
    port: settings.port,
    // 465 is implicit TLS; other ports upgrade with STARTTLS when the server offers it.
    secure: settings.port === 465,
    auth: settings.user ? { user: settings.user, pass: settings.password } : undefined,
    connectionTimeout: timeoutMs,
    greetingTimeout: timeoutMs,
    socketTimeout: timeoutMs,
  }) as unknown as MailTransport;
}

export function createInvitationMailer(
  options: {
    settings?: SmtpSettings | null;
    transport?: MailTransport;
    timeoutMs?: number;
  } = {},
): InvitationMailer {
  const timeoutMs = options.timeoutMs ?? SEND_TIMEOUT_MS;
  const settings = options.settings === undefined ? smtpSettingsFromEnv() : options.settings;
  let transport = options.transport;

  function transportOrNull(): MailTransport | null {
    if (transport) return transport;
    if (!settings) return null;
    transport = nodemailerTransport(settings, timeoutMs);
    return transport;
  }

  async function run(work: (t: MailTransport) => Promise<unknown>): Promise<SendOutcome> {
    const current = transportOrNull();
    if (!current) return { ok: false, errorType: "SmtpNotConfigured" };
    try {
      await withDeadline(work(current), timeoutMs);
      return { ok: true };
    } catch (error) {
      return { ok: false, errorType: smtpErrorType(error) };
    }
  }

  return {
    send(email) {
      const from = settings?.from ?? "";
      return run((t) => t.sendMail(buildInvitationMessage(email, from)));
    },
    verify() {
      return run((t) => t.verify());
    },
  };
}
