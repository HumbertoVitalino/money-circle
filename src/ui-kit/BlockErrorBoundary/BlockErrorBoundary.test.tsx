// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlockError, BlockErrorBoundary } from "./BlockErrorBoundary";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

// Intent 261206, U4 (F4.2, NFR3.32): one block that fails shows its own notice with [Tentar de
// novo]; the others go on.
let shouldThrow = true;
function Failing(): never | React.ReactElement {
  if (shouldThrow) throw Object.assign(new Error("secret value R$ 1.234,56"), { digest: "d-42" });
  return <p data-testid="recovered">Gastos</p>;
}

beforeEach(() => {
  shouldThrow = true;
  refresh.mockClear();
  // React logs the caught error; the test keeps the output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("BlockErrorBoundary", () => {
  it("keeps the failure inside its block; the sibling block still shows", () => {
    render(
      <>
        <BlockErrorBoundary message="Não foi possível carregar os gastos." block="expenses">
          <Failing />
        </BlockErrorBoundary>
        <BlockErrorBoundary message="Não foi possível carregar o saldo." block="balance">
          <p data-testid="balance-ok">Saldo do mês</p>
        </BlockErrorBoundary>
      </>,
    );
    const notice = screen.getByTestId("block-error-expenses");
    expect(notice).toHaveAttribute("role", "alert");
    // Intent 261214 (FR6.2): a card like the block it replaces.
    expect(notice).toHaveClass("rounded-card", "bg-card");
    expect(notice).toHaveTextContent("Não foi possível carregar os gastos.");
    // Only the opaque code, never the error message (NFR13.2).
    expect(notice).toHaveTextContent("Código: d-42");
    expect(notice).not.toHaveTextContent("R$ 1.234,56");
    expect(screen.getByTestId("balance-ok")).toBeInTheDocument();
  });

  it("[Tentar de novo] reads the page again and renders the block again", async () => {
    render(
      <BlockErrorBoundary message="Não foi possível carregar os gastos." block="expenses">
        <Failing />
      </BlockErrorBoundary>,
    );
    shouldThrow = false;
    await userEvent.click(screen.getByTestId("block-error-expenses-retry"));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId("recovered")).toBeInTheDocument();
  });

  it("BlockError alone: the message, the code and the retry by keyboard", async () => {
    const onRetried = vi.fn();
    render(<BlockError message="Falhou." detail="Código: c-1" onRetried={onRetried} />);
    await userEvent.tab();
    expect(screen.getByTestId("block-error-retry")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(refresh).toHaveBeenCalled();
    expect(onRetried).toHaveBeenCalled();
    expect(screen.getByTestId("block-error")).toHaveTextContent("Código: c-1");
  });
});
