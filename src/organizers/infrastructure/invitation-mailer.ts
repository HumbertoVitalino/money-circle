// Organizers infrastructure: the SMTP adapter of the invitation emails (tech-stack-decisions.md,
// NFR4.6, NFR9.13). The credentials exist only in the server environment (SMTP_HOST, SMTP_PORT,
// SMTP_USER, SMTP_PASSWORD, INVITE_FROM). Locally they point to the mail catcher of the local
// Supabase, so no email leaves the machine.
//
// Each sending has its own 5 s deadline and runs after the invitation was committed. A failure
// or a timeout is an answer, never an exception: the invitation stays and the screen offers
// "Reenviar" (BR10.7). Only the kind of SMTP error is reported, never an address (NFR13.10).
import { createTransport } from "nodemailer";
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
 * The invitation email (NFR7.7): only the inviter's name, the organizer's name and the link.
 * Nothing about amounts, members or anyone's email. An email reads no CSS variable, so its colours
 * come from brand-colors.ts (intent 261214, FR1.3).
 */
export function buildInvitationMessage(email: InvitationEmail, from: string): MailMessage {
  const inviter = email.inviterName.trim() || "Alguém";
  const subject = `${inviter} convidou você para ${email.organizerName} no Orçabeto`;
  const text = [
    `${inviter} convidou você para organizar o dinheiro de ${email.organizerName} no Orçabeto.`,
    "",
    `Para entrar, abra este link: ${email.link}`,
    "",
    "O convite vale por 7 dias. Se você não esperava este email, ignore-o.",
  ].join("\n");
  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:24px;background:${BRAND_COLORS["cream-50"]};color:${BRAND_COLORS["ink-900"]};font-family:Segoe UI,Arial,sans-serif">
    <h1 style="font-family:Georgia,serif;font-size:24px;font-weight:600;margin:0 0 16px">${escapeHtml(inviter)} convidou você para ${escapeHtml(email.organizerName)}</h1>
    <p style="font-size:15px;line-height:22px;margin:0 0 24px">Organizem o dinheiro juntos no Orçabeto.</p>
    <p style="margin:0 0 24px"><a href="${escapeHtml(email.link)}" style="display:inline-block;background:${BRAND_COLORS["apricot-500"]};color:${BRAND_COLORS["ink-900"]};text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">Aceitar convite</a></p>
    <p style="font-size:12px;line-height:16px;color:${BRAND_COLORS["ink-600"]};margin:0">O convite vale por 7 dias. Se você não esperava este email, ignore-o.</p>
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
