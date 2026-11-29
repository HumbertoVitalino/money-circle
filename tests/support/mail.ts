// Reads the confirmation link from the local Supabase mail catcher (Mailpit), local only.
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
        /https?:\/\/[^"'\s<>]+\/auth\/confirmar\?token_hash=[^"'\s<>&]+&type=[a-z]+/.exec(html);
      if (!match) throw new Error("confirmation link not found in the email");
      return match[0];
    }
    if (Date.now() > deadline) throw new Error(`no email #${nth} to ${email}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
