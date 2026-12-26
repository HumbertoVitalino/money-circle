// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectOnlyAccent, expectOnSheet } from "@/testing/sheet-expectations";
import { InviteDialog, type InviteDialogProps } from "./InviteDialog";
import { shareInvitation } from "./share-invitation";

// Intent 261220 (FR2.3, FR3.1 to FR3.6): the invitation, what happens before and after sending it,
// and the three ways to hand the link over.
const URL = "https://app.local/convite/abc";
const ANSWER = {
  invitationId: "i-1",
  email: "beto@email.com",
  resent: false,
  emailSent: true,
  shareUrl: URL,
  shareText: "Ana convidou você para o organizador Casa.",
};

function browser(parts: { share?: unknown; clipboard?: unknown }) {
  const descriptors = Object.entries(parts).map(([key, value]) => [key, { value }] as const);
  vi.stubGlobal("navigator", Object.create(window.navigator, Object.fromEntries(descriptors)));
}

function setup(overrides: Partial<InviteDialogProps> = {}) {
  const props: InviteDialogProps = {
    invite: vi.fn(async () => ({ ok: true as const, value: ANSWER })),
    onInvited: vi.fn(),
    onClose: vi.fn(),
    returnFocus: vi.fn(),
    ...overrides,
  };
  render(<InviteDialog {...props} />);
  return props;
}

afterEach(() => vi.unstubAllGlobals());

describe("InviteDialog", () => {
  it("says what is going to happen before sending (FR3.1)", () => {
    setup({ cancelLabel: "Agora não" });
    expect(screen.getByTestId("invite-explanation")).toHaveTextContent(
      "A pessoa recebe um email com o convite e precisa entrar com esse mesmo email. O convite vale por 7 dias.",
    );
    expect(screen.getByTestId("invite-cancel")).toHaveTextContent("Agora não");
    expectOnlyAccent("invite-send");
  });

  it("sends once, says to whom and gives the focus to the result (FR3.2)", async () => {
    const props = setup();
    await userEvent.type(screen.getByTestId("invite-email-input"), "beto@email.com{Enter}");
    const sent = await screen.findByTestId("invite-sent");
    expect(sent).toHaveTextContent("Convite enviado para beto@email.com");
    expect(sent).toHaveFocus();
    expect(screen.getByTestId("invite-result-hint")).toHaveTextContent(
      "A pessoa precisa entrar com beto@email.com.",
    );
    expect(props.invite).toHaveBeenCalledTimes(1);
    expect(props.onInvited).toHaveBeenCalledWith(ANSWER);
    expect(props.onClose).not.toHaveBeenCalled();
    expectOnSheet({ name: "Convite", testId: "invite-dialog", level: 0, action: "invite-done" });
    expectOnlyAccent("invite-done");
  });

  it("makes sharing the main action when the email failed (FR3.5)", () => {
    setup({ sent: { ...ANSWER, emailSent: false } });
    expect(screen.getByTestId("invite-sent")).toHaveTextContent(
      "O convite foi criado, mas o email não saiu. Mande o link para a pessoa.",
    );
    expectOnlyAccent("invite-share");
  });

  it("opens the share sheet of the phone with the text and the link (FR3.2, FR3.3)", async () => {
    const share = vi.fn(async () => undefined);
    setup({ sent: ANSWER });
    browser({ share });
    await userEvent.click(screen.getByTestId("invite-share"));
    expect(share).toHaveBeenCalledWith({ text: ANSWER.shareText, url: URL });
    expect(screen.getByTestId("share-status")).toBeEmptyDOMElement();
  });

  it("copies the link and says so without the share sheet (FR3.2)", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    setup({ sent: ANSWER });
    browser({ share: undefined, clipboard: { writeText } });
    await user.click(screen.getByTestId("invite-share"));
    await waitFor(() =>
      expect(screen.getByTestId("share-status")).toHaveTextContent(
        "Link copiado. Agora é só colar na conversa.",
      ),
    );
    expect(writeText).toHaveBeenCalledWith(`${ANSWER.shareText} ${URL}`);
  });

  it("shows the link to copy by hand when neither works", async () => {
    setup({ sent: ANSWER });
    browser({
      share: undefined,
      clipboard: { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) },
    });
    await userEvent.click(screen.getByTestId("invite-share"));
    expect(await screen.findByLabelText("Copie este link e mande para a pessoa")).toHaveValue(URL);
  });
});

describe("shareInvitation", () => {
  const refused = (name: string) =>
    vi.fn(async () => Promise.reject(Object.assign(new Error(), { name })));
  const clipboard = () => ({ writeText: vi.fn(async () => undefined) }) as unknown as Clipboard;

  it("takes a closed share sheet as a choice, not a failure, and copies nothing", async () => {
    const copy = clipboard();
    expect(await shareInvitation(ANSWER, { share: refused("AbortError"), clipboard: copy })).toBe(
      "dismissed",
    );
    expect(copy.writeText).not.toHaveBeenCalled();
  });

  it("copies when the browser refuses to share", async () => {
    expect(
      await shareInvitation(ANSWER, { share: refused("NotAllowedError"), clipboard: clipboard() }),
    ).toBe("copied");
  });
});
