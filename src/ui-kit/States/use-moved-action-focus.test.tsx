// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./States";
import { useMovedActionFocus } from "./use-moved-action-focus";

// Intent 261214, U4 (FR7.2, NFR2): the action of a list changes place with the first and the last
// item, and the focus that was on it, or on the item that left, goes with it.
function List({ items }: { items: string[] }) {
  const empty = items.length === 0;
  const ref = useMovedActionFocus(empty);
  const action = <button ref={ref}>Adicionar</button>;
  return (
    <>
      <button>Outro</button>
      {empty ? (
        <EmptyState action={action}>Nada</EmptyState>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item}>
              <button>{item}</button>
            </li>
          ))}
        </ul>
      )}
      {empty ? null : action}
    </>
  );
}

const button = (name: string) => screen.getByRole("button", { name });

describe("useMovedActionFocus", () => {
  it("does not take the focus when the screen opens, empty or not", () => {
    const { unmount } = render(<List items={[]} />);
    expect(document.body).toHaveFocus();
    unmount();
    render(<List items={["Salário"]} />);
    expect(document.body).toHaveFocus();
  });

  it("follows the action to under the list with the first item", () => {
    const { rerender } = render(<List items={[]} />);
    const before = button("Adicionar");
    before.focus();
    rerender(<List items={["Salário"]} />);
    expect(before).not.toBeInTheDocument();
    expect(button("Adicionar")).toHaveFocus();
  });

  it("goes to the action of the empty list when the last item leaves with the focus", () => {
    const { rerender } = render(<List items={["Salário"]} />);
    button("Salário").focus();
    rerender(<List items={[]} />);
    expect(button("Adicionar")).toHaveFocus();
  });

  it("never takes the focus from something else on the screen", () => {
    const { rerender } = render(<List items={[]} />);
    button("Outro").focus();
    rerender(<List items={["Salário"]} />);
    expect(button("Outro")).toHaveFocus();
  });

  it("leaves the focus alone while the list only grows", () => {
    const { rerender } = render(<List items={["Salário"]} />);
    rerender(<List items={["Salário", "Freela"]} />);
    expect(document.body).toHaveFocus();
  });
});
