// Intent 261214, U4 (FR7.2, NFR2): the main action of a list sits inside its empty state and moves
// under the list with the first item (and back with the last one). It is another button then, and
// the focus that was on it, or on the item that left, would fall to the top of the page: it follows
// the action instead. It never takes the focus from anything else.
import { type RefObject, useEffect, useRef } from "react";

export function useMovedActionFocus(empty: boolean): RefObject<HTMLButtonElement | null> {
  const action = useRef<HTMLButtonElement>(null);
  const before = useRef(empty);

  useEffect(() => {
    if (before.current === empty) return;
    before.current = empty;
    if (document.activeElement === document.body) action.current?.focus();
  }, [empty]);

  return action;
}
