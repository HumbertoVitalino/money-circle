import { describe, expect, it, vi } from "vitest";
import { checkConfigHealth } from "./config-health";

const TOKEN = "h".repeat(40);
const GOOD = {
  expectedToken: TOKEN,
  sessionMetaSecret: "s".repeat(64),
  privacyContactEmail: "privacidade@orcabeto.com.br",
};

describe("checkConfigHealth (cicd-pipeline stage 7)", () => {
  it("answers ok with the right token and a valid configuration", () => {
    expect(checkConfigHealth(TOKEN, GOOD)).toEqual({ status: 200, body: { status: "ok" } });
  });

  it("answers não autorizado without the right token, or when no token is configured", () => {
    expect(checkConfigHealth(null, GOOD).status).toBe(401);
    expect(checkConfigHealth("wrong", GOOD).status).toBe(401);
    expect(checkConfigHealth("", { ...GOOD, expectedToken: "" }).status).toBe(401);
  });

  it("answers indisponível for a secret of the wrong length or a missing email", () => {
    expect(checkConfigHealth(TOKEN, { ...GOOD, sessionMetaSecret: "s".repeat(32) }).status).toBe(
      503,
    );
    expect(checkConfigHealth(TOKEN, { ...GOOD, privacyContactEmail: undefined }).status).toBe(503);
    expect(checkConfigHealth(TOKEN, { ...GOOD, privacyContactEmail: "nao-e-email" }).status).toBe(
      503,
    );
  });

  it("never writes a configured value to the log", () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const error = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      checkConfigHealth(TOKEN, { ...GOOD, sessionMetaSecret: "segredo-curto" });
      const written = JSON.stringify([
        write.mock.calls,
        error.mock.calls,
        log.mock.calls,
        logError.mock.calls,
      ]);
      expect(written).not.toContain("segredo-curto");
      expect(written).not.toContain(TOKEN);
      expect(written).not.toContain("privacidade@");
    } finally {
      write.mockRestore();
      error.mockRestore();
      log.mockRestore();
      logError.mockRestore();
    }
  });
});
