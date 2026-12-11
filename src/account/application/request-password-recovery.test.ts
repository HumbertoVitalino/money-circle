import { describe, expect, it, vi } from "vitest";
import { requestPasswordRecovery } from "./request-password-recovery";

function deps(options: { allowed?: boolean; send?: () => Promise<{ errorCode?: string }> } = {}) {
  const reports: string[] = [];
  const sendRecoveryEmail = vi.fn(options.send ?? (async () => ({})));
  const allowRecovery = vi.fn(async () => options.allowed ?? true);
  return {
    reports,
    sendRecoveryEmail,
    allowRecovery,
    deps: {
      limiter: { allowRecovery },
      sendRecoveryEmail,
      report: (outcome: string) => reports.push(outcome),
    },
  };
}

const SAME = { ok: true, value: { sent: true } };

describe("requestPasswordRecovery (BR21.9, BR21.20)", () => {
  it("sends the link to the normalized email and answers the same", async () => {
    const d = deps();
    expect(await requestPasswordRecovery({ email: " Ana@Exemplo.com " }, d.deps)).toEqual(SAME);
    expect(d.allowRecovery).toHaveBeenCalledWith("ana@exemplo.com");
    expect(d.sendRecoveryEmail).toHaveBeenCalledWith("ana@exemplo.com");
    expect(d.reports).toEqual(["ok"]);
  });

  it("does not call the provider above the limit, and answers the same", async () => {
    const d = deps({ allowed: false });
    expect(await requestPasswordRecovery({ email: "ana@exemplo.com" }, d.deps)).toEqual(SAME);
    expect(d.sendRecoveryEmail).not.toHaveBeenCalled();
    expect(d.reports).toEqual(["rate_limited"]);
  });

  it("answers the same when the provider refuses, reporting only the code", async () => {
    const d = deps({ send: async () => ({ errorCode: "over_email_send_rate_limit" }) });
    expect(await requestPasswordRecovery({ email: "ana@exemplo.com" }, d.deps)).toEqual(SAME);
    expect(d.reports).toEqual(["over_email_send_rate_limit"]);
    expect(d.reports.join()).not.toContain("ana");
  });

  it("answers the same when the provider or the limiter throws", async () => {
    const d = deps({
      send: async () => {
        throw new TypeError("fetch failed for ana@exemplo.com");
      },
    });
    expect(await requestPasswordRecovery({ email: "ana@exemplo.com" }, d.deps)).toEqual(SAME);
    expect(d.reports).toEqual(["TypeError"]);
  });

  it.each(["", "ana@", 42, null])(
    "refuses the invalid email %j without calling anything",
    async (email) => {
      const d = deps();
      expect(await requestPasswordRecovery({ email }, d.deps)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", fields: [{ field: "email", reason: "email.invalid" }] },
      });
      expect(d.allowRecovery).not.toHaveBeenCalled();
      expect(d.sendRecoveryEmail).not.toHaveBeenCalled();
    },
  );
});
