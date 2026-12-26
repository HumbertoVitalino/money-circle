import { describe, expect, it } from "vitest";
import { SessionRevokedError } from "@/platform/db/errors";
import { UnexpectedError } from "@/platform/log/observe";
import { orSessionEnded, SESSION_ENDED_PATH } from "./session-ended";

class Redirected extends Error {
  constructor(readonly path: string) {
    super(path);
  }
}

const goTo = (path: string): never => {
  throw new Redirected(path);
};

describe("orSessionEnded (BR21.22)", () => {
  it("returns the page data when the session is live", async () => {
    await expect(orSessionEnded(Promise.resolve(42), goTo)).resolves.toBe(42);
  });

  it("redirects to /auth/sair?motivo=sessao when the session was revoked", async () => {
    await expect(
      orSessionEnded(Promise.reject(new SessionRevokedError()), goTo),
    ).rejects.toMatchObject({ path: SESSION_ENDED_PATH });
    expect(SESSION_ENDED_PATH).toBe("/auth/sair?motivo=sessao");
  });

  it("also redirects when observe wrapped the revoked session in an UnexpectedError", async () => {
    const wrapped = new UnexpectedError("c", { cause: new SessionRevokedError() });
    await expect(orSessionEnded(Promise.reject(wrapped), goTo)).rejects.toBeInstanceOf(Redirected);
  });

  it("rethrows any other failure untouched", async () => {
    const failure = new TypeError("boom");
    await expect(orSessionEnded(Promise.reject(failure), goTo)).rejects.toBe(failure);
  });
});
