// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import type { ContinueState } from "./actions";
import { type ContinueAction, RecoveryContinue } from "./RecoveryContinue";

// F4.3, BR21.10: only "Continuar" spends the link.
const TOKEN = "pkce_0123456789abcdef";

function setup(answer: ContinueState) {
  const continueAction = vi.fn<ContinueAction>(async () => answer);
  render(<RecoveryContinue tokenHash={TOKEN} continueAction={continueAction} />);
  return continueAction;
}

describe("RecoveryContinue", () => {
  it("spends nothing on opening: it waits for Continuar", () => {
    const continueAction = setup({ status: "idle" });
    expect(screen.getByTestId("recovery-continue")).toHaveTextContent("Continuar");
    expectOnlyAccent("recovery-continue");
    expect(continueAction).not.toHaveBeenCalled();
  });

  it("sends the token hash on Continuar", async () => {
    const continueAction = setup({ kind: "expired" });
    await userEvent.click(screen.getByTestId("recovery-continue"));
    expect(continueAction.mock.calls[0]?.[1].get("token_hash")).toBe(TOKEN);
  });

  it("says 'Este link já foi usado' and offers another link", async () => {
    setup({ kind: "used" });
    await userEvent.click(screen.getByTestId("recovery-continue"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este link já foi usado");
    expect(screen.getByTestId("recovery-ask-again")).toHaveAttribute("href", "/recuperar-senha");
    expect(screen.queryByTestId("recovery-continue")).not.toBeInTheDocument();
  });

  it("says 'Este link expirou' and offers another link", async () => {
    setup({ kind: "expired" });
    await userEvent.click(screen.getByTestId("recovery-continue"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este link expirou");
    expect(screen.getByTestId("recovery-ask-again")).toHaveTextContent("Pedir outro link");
    expect(screen.getByTestId("recovery-ask-again")).toHaveClass("text-accent-ink");
  });

  it("keeps Continuar to try again when the provider was unavailable", async () => {
    setup({ kind: "unavailable" });
    await userEvent.click(screen.getByTestId("recovery-continue"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Tente de novo em alguns minutos");
    expect(screen.getByTestId("recovery-continue")).toBeInTheDocument();
  });
});
