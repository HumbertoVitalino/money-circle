import { describe, expect, it } from "vitest";
import { DELETE_CONFIRMATION, isDeletionConfirmed } from "./account-deletion";

describe("deletion confirmation (BR21.16)", () => {
  it("accepts exactly EXCLUIR", () => {
    expect(DELETE_CONFIRMATION).toBe("EXCLUIR");
    expect(isDeletionConfirmed("EXCLUIR")).toBe(true);
  });

  it("ignores spaces at the ends", () => {
    expect(isDeletionConfirmed("  EXCLUIR \n")).toBe(true);
  });

  it.each(["excluir", "Excluir", "EXCLUI", "EX CLUIR", "EXCLUIR!", "", null, undefined, 1])(
    "refuses %j",
    (text) => {
      expect(isDeletionConfirmed(text)).toBe(false);
    },
  );
});
