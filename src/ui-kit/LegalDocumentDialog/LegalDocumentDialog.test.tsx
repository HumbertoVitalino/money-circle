// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { LegalBlock } from "@/account/legal/markdown";
import { LegalDocumentDialog } from "./LegalDocumentDialog";
import { LegalText } from "./LegalText";

// F1, BR21.1, NFR8.7: the text over the screen, named by the document, focus back to the link.
const BLOCKS: LegalBlock[] = [
  { type: "h1", text: "Política de privacidade" },
  { type: "h2", text: "Quais dados guardamos" },
  {
    type: "p",
    content: [
      { text: "Guardamos ", strong: false },
      { text: "só o necessário", strong: true },
      { text: ".", strong: false },
    ],
  },
  { type: "ul", items: [[{ text: "Email", strong: false }], [{ text: "Nome", strong: false }]] },
];

function setup() {
  render(
    <LegalDocumentDialog
      title="Política de privacidade"
      blocks={BLOCKS}
      href="/politica-de-privacidade"
      testId="policy"
    />,
  );
  return screen.getByTestId("policy-link");
}

describe("LegalDocumentDialog", () => {
  it("is a link with the public address that announces a dialog", () => {
    const link = setup();
    expect(link).toHaveAttribute("href", "/politica-de-privacidade");
    expect(link).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the text in a dialog named by the document", async () => {
    await userEvent.click(setup());
    const dialog = await screen.findByRole("dialog", { name: "Política de privacidade" });
    expect(dialog).toHaveTextContent("Quais dados guardamos");
    expect(dialog).toHaveTextContent("só o necessário");
  });

  it("closes with Fechar and gives the focus back to the link", async () => {
    const link = setup();
    await userEvent.click(link);
    await userEvent.click(await screen.findByTestId("policy-close"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(link).toHaveFocus());
  });

  it("rises like the sheets, on their layer, with the card corners and the hand-lettered title (intent 261214, U3)", async () => {
    await userEvent.click(setup());
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveClass("motion-sheet", "rounded-card", "z-(--layer-sheet)");
    expect(screen.getByTestId("policy-overlay")).toHaveClass("motion-overlay", "bg-overlay");
    expect(screen.getByRole("heading", { name: "Política de privacidade" })).toHaveClass(
      "type-section",
    );
  });

  it("closes with Escape", async () => {
    await userEvent.click(setup());
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens from the keyboard", async () => {
    const link = setup();
    link.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("leaves a modified click to the browser (new tab), without opening the dialog", () => {
    const link = setup();
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
    fireEvent(link, event);
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("LegalText", () => {
  it("renders the headings, the strong text and the list as elements, never markup", () => {
    render(
      <LegalText
        blocks={[
          ...BLOCKS,
          { type: "p", content: [{ text: "<img src=x onerror=alert(1)>", strong: false }] },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Política de privacidade");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Quais dados guardamos");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("só o necessário").tagName).toBe("STRONG");
    expect(screen.getByTestId("legal-text").querySelector("img")).toBeNull();
  });

  it("uses the named scale: the titles hand-lettered, the text in the reading font (intent 261214, FR6.1)", () => {
    render(<LegalText blocks={BLOCKS} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("type-title");
    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("type-section");
    expect(screen.getByTestId("legal-text")).toHaveClass("type-body");
  });

  it("drops the document's title and lowers the sections inside a dialog", () => {
    render(<LegalText blocks={BLOCKS} headingLevel={2} />);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("Quais dados guardamos");
  });
});
