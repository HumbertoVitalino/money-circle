// Reads the confirmation link and, since U3, the invitation emails from the local Supabase mail
// catcher (Mailpit), local only.
// Used by the integration and the end-to-end tests.

function mailUrl(): string {
  const value = process.env.LOCAL_MAIL_URL;
  if (!value) throw new Error("LOCAL_MAIL_URL is not set; run `npm run db:start`");
  return value;
}

interface MailSummary {
  ID: string;
  Created: string;
}

async function messagesTo(email: string): Promise<MailSummary[]> {
  const query = encodeURIComponent(`to:"${email}"`);
  const response = await fetch(`${mailUrl()}/api/v1/search?query=${query}`);
  if (!response.ok) throw new Error(`mail catcher: HTTP ${response.status}`);
  const body = (await response.json()) as { messages?: MailSummary[] };
  return body.messages ?? [];
}

export async function countMessagesTo(email: string): Promise<number> {
  return (await messagesTo(email)).length;
}

export interface CapturedMessage {
  subject: string;
  text: string;
  html: string;
  from: string;
}

/** Waits for the n-th (1-based) message to `email` and returns it as the catcher stored it. */
export async function messageFor(
  email: string,
  nth = 1,
  timeoutMs = 15_000,
): Promise<CapturedMessage> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const messages = (await messagesTo(email)).sort((a, b) => a.Created.localeCompare(b.Created));
    const message = messages[nth - 1];
    if (message) {
      const response = await fetch(`${mailUrl()}/api/v1/message/${message.ID}`);
      const body = (await response.json()) as {
        Subject?: string;
        HTML?: string;
        Text?: string;
        From?: { Address?: string };
      };
      return {
        subject: body.Subject ?? "",
        text: body.Text ?? "",
        html: body.HTML ?? "",
        from: body.From?.Address ?? "",
      };
    }
    if (Date.now() > deadline) throw new Error(`no email #${nth} to ${email}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/** Waits for the n-th invitation email to `email` and returns the invitation link in it (U3). */
export async function invitationLinkFor(
  email: string,
  nth = 1,
  timeoutMs = 15_000,
): Promise<string> {
  const message = await messageFor(email, nth, timeoutMs);
  const match = /https?:\/\/[^"'\s<>]+\/convite\/[A-Za-z0-9_-]{43}/.exec(
    `${message.text} ${message.html}`,
  );
  if (!match) throw new Error("invitation link not found in the email");
  return match[0];
}

/** U7: waits for the n-th recovery email to `email` and returns its /auth/recuperar link. */
export async function recoveryLinkFor(
  email: string,
  nth = 1,
  timeoutMs = 15_000,
): Promise<string> {
  const message = await messageFor(email, nth, timeoutMs);
  const match = /https?:\/\/[^"'\s<>]+\/auth\/recuperar\?token_hash=[A-Za-z0-9_-]+/.exec(
    `${message.text} ${message.html}`.replaceAll("&amp;", "&"),
  );
  if (!match) throw new Error("recovery link not found in the email");
  return match[0];
}

/** Waits for the n-th (1-based) message to `email` and returns the confirmation link in it. */
export async function confirmationLinkFor(
  email: string,
  nth = 1,
  timeoutMs = 15_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const messages = (await messagesTo(email)).sort((a, b) => a.Created.localeCompare(b.Created));
    const message = messages[nth - 1];
    if (message) {
      const response = await fetch(`${mailUrl()}/api/v1/message/${message.ID}`);
      const body = (await response.json()) as { HTML?: string; Text?: string };
      const html = `${body.HTML ?? ""} ${body.Text ?? ""}`.replaceAll("&amp;", "&");
      const match =
        /https?:\/\/[^"'\s<>]+\/auth\/confirmar(?:\/convite\/[A-Za-z0-9_-]{43})?\?token_hash=[^"'\s<>&]+&type=[a-z]+/.exec(
          html,
        );
      if (!match) throw new Error("confirmation link not found in the email");
      return match[0];
    }
    if (Date.now() > deadline) throw new Error(`no email #${nth} to ${email}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
