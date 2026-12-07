// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { type OwnershipChoice as Choice, ownershipOptions, SPLIT } from "@/ledger/domain/ownership";
import {
  OwnershipChoice,
  OwnershipSection,
  pickedMembers,
  SHORT_NAME_LENGTH,
  shortLabel,
} from "./OwnershipChoice";

// Intent 261206, U3 (BR1.4, BR1.6, BR3.4, BR9.1; NFR6.3; interaction-spec.md OwnershipChoice):
// the states default, only-other, member-pick, reconfirm and disabled, and the keyboard.
const ANA = "m-ana";
const RAFA = "m-rafa";
const BIA = "m-bia";
const LONG = "Maria Aparecida dos Santos";

const optionsFor = (names: [string, string][]) =>
  ownershipOptions({
    viewerMembershipId: ANA,
    author: { membershipId: ANA, name: "Ana" },
    activeMembers: names.map(([membershipId, name]) => ({ membershipId, name })),
  });

function Harness({
  names,
  initial = SPLIT,
  onChange = vi.fn(),
  ...rest
}: {
  names: [string, string][];
  initial?: Choice;
  onChange?: (choice: Choice) => void;
  disabled?: boolean;
  reconfirmName?: string | null;
  confirmed?: boolean;
}) {
  const [value, setValue] = useState<Choice>(initial);
  return (
    <OwnershipChoice
      options={optionsFor(names)}
      value={value}
      onChange={(choice) => {
        setValue(choice);
        onChange(choice);
      }}
      {...rest}
    />
  );
}

describe("OwnershipChoice (intent 261206 U3)", () => {
  it("default: a radiogroup 'De quem é' with Dividida checked, Só minha and Só de Rafa", () => {
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]}
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "De quem é" });
    expect(group).toBeInTheDocument();
    expect(screen.getByTestId("ownership-split")).toBeChecked();
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
      "Dividida",
      "Só minha",
      "Só de Rafa",
    ]);
    expect(screen.queryByTestId("ownership-sentence")).not.toBeInTheDocument();
  });

  it("only-other: choosing Só de Rafa shows the sentence, linked to the group (BR9.1)", async () => {
    const onChange = vi.fn();
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByTestId(`ownership-member-${RAFA}`));
    expect(onChange).toHaveBeenCalledWith({ ownership: "member", ownerMembershipId: RAFA });
    const sentence = "Rafa precisa confirmar este gasto. Até lá ele não desconta de ninguém.";
    expect(screen.getByTestId("ownership-sentence")).toHaveTextContent(sentence);
    expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription(sentence);
  });

  it("a single active member: only Dividida and Só minha (BR1.6)", () => {
    render(<Harness names={[[ANA, "Ana"]]} />);
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });

  it("member-pick: with two or more others, they are behind Só de..., in a listbox with the keyboard", async () => {
    const onChange = vi.fn();
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
          [BIA, LONG],
        ]}
        onChange={onChange}
      />,
    );
    expect(screen.queryByTestId(`ownership-member-${RAFA}`)).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("ownership-member-pick"));
    const list = screen.getByRole("listbox", { name: "Só de quem" });
    expect(list).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith({ ownership: "member", ownerMembershipId: RAFA });
    const rafa = screen.getByTestId(`ownership-option-member-${RAFA}`);
    expect(rafa).toHaveAttribute("aria-selected", "true");
    rafa.focus();
    await userEvent.keyboard("{ArrowDown}");
    const bia = screen.getByTestId(`ownership-option-member-${BIA}`);
    expect(bia).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith({ ownership: "member", ownerMembershipId: BIA });
    // A long name is shortened on screen and kept whole in the accessible name.
    expect(bia).toHaveAccessibleName(`Só de ${LONG}`);
    expect(bia).toHaveTextContent(shortLabel(LONG));
  });

  it("reconfirm: the warning of BR3.4, without the sentence of a choice already confirmed", () => {
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]}
        initial={{ ownership: "member", ownerMembershipId: RAFA }}
        reconfirmName="Rafa"
        confirmed
      />,
    );
    expect(screen.queryByTestId("ownership-sentence")).not.toBeInTheDocument();
    expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription(
      "Rafa vai precisar confirmar este gasto de novo.",
    );
  });

  it("disabled: no option can be chosen", async () => {
    const onChange = vi.fn();
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]}
        onChange={onChange}
        disabled
      />,
    );
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
    await userEvent.click(screen.getByTestId("ownership-author"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("the keyboard: Tab enters the group and the arrows move the choice (NFR6.3)", async () => {
    const onChange = vi.fn();
    render(
      <Harness
        names={[
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]}
        onChange={onChange}
      />,
    );
    await userEvent.tab();
    expect(screen.getByTestId("ownership-split")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith({ ownership: "author", ownerMembershipId: null });
  });
});

describe("helpers and the section of Mais opções", () => {
  it("shortens only names longer than the limit", () => {
    expect(shortLabel("Rafa")).toBe("Rafa");
    expect(shortLabel(LONG)).toHaveLength(SHORT_NAME_LENGTH);
    expect(shortLabel(LONG).endsWith("…")).toBe(true);
  });

  it("groups the other members only with two or more of them", () => {
    expect(
      pickedMembers(
        optionsFor([
          [ANA, "Ana"],
          [RAFA, "Rafa"],
        ]),
      ),
    ).toEqual([]);
    expect(
      pickedMembers(
        optionsFor([
          [ANA, "Ana"],
          [RAFA, "Rafa"],
          [BIA, "Bia"],
        ]),
      ).map((o) => o.key),
    ).toEqual([`member:${RAFA}`, `member:${BIA}`]);
  });

  it("renders the section only for an expense with options", () => {
    const ctx = {
      kind: "expense" as const,
      ownershipOptions: optionsFor([
        [ANA, "Ana"],
        [RAFA, "Rafa"],
      ]),
      ownership: SPLIT,
      setOwnership: vi.fn(),
    };
    const { rerender } = render(<OwnershipSection ctx={ctx} />);
    expect(screen.getByTestId("ownership")).toBeInTheDocument();
    rerender(<OwnershipSection ctx={{ ...ctx, ownershipOptions: [] }} />);
    expect(screen.queryByTestId("ownership")).not.toBeInTheDocument();
    rerender(<OwnershipSection ctx={{ splitMode: "split" }} />);
    expect(screen.queryByTestId("ownership")).not.toBeInTheDocument();
  });
});
