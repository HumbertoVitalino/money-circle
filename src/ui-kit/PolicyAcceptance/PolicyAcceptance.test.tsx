// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { PolicyAcceptance, type PolicyAcceptanceProps } from "./PolicyAcceptance";

// F1, F3; BR21.1, BR21.2; NFR8.7.
const DOCS = {
  policy: {
    title: "Política de privacidade",
    href: "/politica-de-privacidade",
    blocks: [{ type: "p" as const, content: [{ text: "Texto da política.", strong: false }] }],
  },
  terms: {
    title: "Termos de uso",
    href: "/termos-de-uso",
    blocks: [{ type: "p" as const, content: [{ text: "Texto dos termos.", strong: false }] }],
  },
};

function Harness(props: Partial<PolicyAcceptanceProps> & { onToggle?: (v: boolean) => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <PolicyAcceptance
      checked={checked}
      onChange={(value) => {
        setChecked(value);
        props.onToggle?.(value);
      }}
      {...DOCS}
      {...props}
    />
  );
}

describe("PolicyAcceptance", () => {
  it("is a checkbox named by the whole sentence", () => {
    render(<Harness />);
    const box = screen.getByTestId("policy-acceptance-box");
    expect(box).toHaveAccessibleName("Li e aceito a política de privacidade e os termos de uso");
    expect(box).not.toBeChecked();
  });

  it("ticks with a click on the box and with the space key", async () => {
    const onToggle = vi.fn();
    render(<Harness onToggle={onToggle} />);
    const box = screen.getByRole("checkbox");
    await userEvent.click(box);
    expect(box).toBeChecked();
    await userEvent.keyboard(" ");
    expect(box).not.toBeChecked();
    expect(onToggle).toHaveBeenNthCalledWith(1, true);
    expect(onToggle).toHaveBeenNthCalledWith(2, false);
  });

  it("ticks by the words of the sentence, but not by the links", async () => {
    render(<Harness />);
    const box = screen.getByTestId("policy-acceptance-box");
    await userEvent.click(screen.getByText("Li e aceito a"));
    expect(box).toBeChecked();
    await userEvent.click(screen.getByTestId("policy-acceptance-terms-link"));
    // The modal dialog hides the page from assistive technology; the box keeps its state.
    expect(await screen.findByRole("dialog", { name: "termos de uso" })).toHaveTextContent(
      "Texto dos termos.",
    );
    expect(box).toBeChecked();
  });

  it("opens each text over the screen from its link", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByTestId("policy-acceptance-policy-link"));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Texto da política.");
  });

  // Intent 261214, U4 (FR6.1): the two links like every link inside a sentence of the app.
  it("writes the two texts as underlined links in the dark apricot, with their public address", () => {
    render(<Harness />);
    for (const [kind, href] of [
      ["policy", DOCS.policy.href],
      ["terms", DOCS.terms.href],
    ]) {
      const link = screen.getByTestId(`policy-acceptance-${kind}-link`);
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveClass("text-accent-ink", "underline");
    }
  });

  it("ties the error to the box with aria-describedby", () => {
    render(
      <Harness error="Para continuar, aceite a política de privacidade e os termos de uso." />,
    );
    const box = screen.getByRole("checkbox");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveAccessibleDescription(
      "Para continuar, aceite a política de privacidade e os termos de uso.",
    );
  });

  it("has no error description when there is no error", () => {
    render(<Harness />);
    expect(screen.getByRole("checkbox")).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByTestId("policy-acceptance-error")).not.toBeInTheDocument();
  });

  it("is sent in a form under its name only when ticked", async () => {
    const { container } = render(
      <form>
        <Harness name="accepted" />
      </form>,
    );
    const form = container.querySelector("form") as HTMLFormElement;
    expect(new FormData(form).get("accepted")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox"));
    expect(new FormData(form).get("accepted")).toBe("on");
  });
});
