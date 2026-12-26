import { describe, expect, it } from "vitest";
import {
  createInvitationMailer,
  smtpSettingsFromEnv,
} from "@/organizers/infrastructure/invitation-mailer";
import { uniqueEmail } from "../support/db";
import { countMessagesTo, invitationLinkFor, messageFor } from "../../support/mail";

// The SMTP adapter against the mail catcher of the local Supabase, exposed on SMTP_PORT by
// supabase/config.jsonc (infrastructure-specification.md). Nothing leaves the machine.
const CODE = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";

describe("invitation email through the local SMTP", () => {
  it("is configured locally by scripts/local-env.mjs", () => {
    expect(smtpSettingsFromEnv()).toMatchObject({ host: "127.0.0.1", port: 54325 });
  });

  it("delivers the invitation to the catcher with the link, the inviter and the organizer", async () => {
    const to = uniqueEmail("convite");
    const mailer = createInvitationMailer();
    const link = `http://localhost:3000/convite/${CODE}`;
    expect(await mailer.send({ to, inviterName: "Rafa", organizerName: "Casa", link })).toEqual({
      ok: true,
    });
    const message = await messageFor(to);
    expect(message.subject).toBe("Rafa convidou você para Casa no Orçabeto");
    expect(message.from).toBe(process.env.INVITE_FROM);
    expect(await invitationLinkFor(to)).toBe(link);
  });

  it("verifies the connection without sending anything (the SMTP health check)", async () => {
    const to = uniqueEmail("ninguem");
    expect(await createInvitationMailer().verify()).toEqual({ ok: true });
    expect(await countMessagesTo(to)).toBe(0);
  });

  it("answers the failure kind when the SMTP server cannot be reached", async () => {
    const mailer = createInvitationMailer({
      settings: { host: "127.0.0.1", port: 1, user: "", password: "", from: "x@teste.local" },
      timeoutMs: 2_000,
    });
    const outcome = await mailer.send({
      to: uniqueEmail("x"),
      inviterName: "Rafa",
      organizerName: "Casa",
      link: `http://localhost:3000/convite/${CODE}`,
    });
    expect(outcome).toMatchObject({ ok: false });
    expect(["SmtpUnavailable", "SmtpTimeout"]).toContain(outcome.ok ? "" : outcome.errorType);
  });
});
