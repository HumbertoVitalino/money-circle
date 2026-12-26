// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InviteHere, type InviteHereProps } from "./InviteHere";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

function setup(overrides: Partial<InviteHereProps> = {}) {
  const props: InviteHereProps = {
    organizerId: "o-1",
    alone: true,
    invitations: [],
    offer: false,
    inviteAction: vi.fn(async ({ email }: { email: string }) => ({
      ok: true as const,
      value: {
        invitationId: "i-1",
        email,
        resent: false,
        emailSent: true,
        shareUrl: "https://app.local/convite/abc",
        shareText: "Ana convidou você.",
      },
    })),
    ...overrides,
  };
  render(<InviteHere {...props} />);
  return props;
}

// Intent 261220 (FR2.3, FR6.1): the invitation in Lançamentos.
describe("InviteHere", () => {
  beforeEach(() => {
    refresh.mockClear();
    window.history.replaceState(null, "", "/inicio?convidar=1");
  });

  it("says she is alone, when the Divisão appears, and offers to invite without apricot (FR6.1)", async () => {
    const props = setup();
    expect(screen.getByTestId("alone-notice")).toHaveTextContent(
      "Só você está neste organizador. A Divisão aparece quando a outra pessoa entrar.",
    );
    expect(document.querySelectorAll(".bg-accent")).toHaveLength(0);
    await userEvent.click(screen.getByTestId("alone-invite"));
    expect(await screen.findByTestId("invite-cancel")).toHaveTextContent("Cancelar");
    await userEvent.type(screen.getByTestId("invite-email-input"), "beto@email.com{Enter}");
    expect(await screen.findByTestId("invite-sent")).toBeInTheDocument();
    expect(props.inviteAction).toHaveBeenCalledWith({
      organizerId: "o-1",
      email: "beto@email.com",
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("shows the state of an open invitation in place of the button (FR6.1)", () => {
    setup({
      invitations: [
        { invitationId: "i-1", email: "beto@email.com", expiresAt: "2026-12-27T15:00:00Z" },
      ],
    });
    expect(screen.getByTestId("alone-invitation")).toHaveTextContent(
      "Convite enviado para beto@email.com, vale até 27/12",
    );
    expect(screen.getByTestId("alone-see-invitation")).toHaveAttribute("href", "/membros");
    expect(screen.queryByTestId("alone-invite")).not.toBeInTheDocument();
  });

  it("opens the offer once after creating, with Agora não, and cleans the address (FR2.3)", async () => {
    setup({ offer: true });
    expect(window.location.search).toBe("");
    expect(screen.getByTestId("invite-cancel")).toHaveTextContent("Agora não");
    await userEvent.click(screen.getByTestId("invite-cancel"));
    await waitFor(() => expect(screen.queryByTestId("invite-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("alone-invite")).toHaveFocus();
  });

  it("shows no notice once someone else is there", () => {
    setup({ alone: false });
    expect(screen.queryByTestId("alone-notice")).not.toBeInTheDocument();
  });
});
