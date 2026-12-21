// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { inviteBannerText } from "@/app/(auth)/InviteBanner";
import { comesBefore, expectOnlyAccent } from "@/testing/sheet-expectations";
import { AcceptInvitation } from "./AcceptInvitation";
import type { AcceptAnswer } from "./invite-handlers";
import { InvitationNotice } from "./InvitationNotice";
import { InvitationWelcome } from "./InvitationWelcome";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const replace = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }));
const signOutAction = vi.fn(async () => ({ ok: true as const, value: null }));
vi.mock("@/app/_server/organizer-use-cases", () => ({ openInvitationFor: vi.fn() }));
vi.mock("@/platform/auth/next-cookies", () => ({ nextCookieJar: vi.fn() }));

// F5 (BR10.4–BR10.6): the accept screen, the notices and the banner text.
describe("AcceptInvitation", () => {
  it("accepts once on opening and confirms the organizer (intent 261220, FR4.3)", async () => {
    const acceptAction = vi.fn(async (): Promise<AcceptAnswer> => ({
      outcome: "accepted",
      organizerId: "casa-id",
    }));
    render(<AcceptInvitation acceptAction={acceptAction} signOutAction={signOutAction} />);
    expect(screen.getByTestId("invitation-accepting")).toHaveTextContent("Abrindo o convite…");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/boas-vindas/organizador/casa-id"));
    expect(acceptAction).toHaveBeenCalledTimes(1);
  });

  it("tells which email the invitation was sent to (BR10.5)", async () => {
    render(
      <AcceptInvitation
        acceptAction={async () => ({ outcome: "other_email", invitedEmail: "ana@email.com" })}
        signOutAction={signOutAction}
      />,
    );
    expect(await screen.findByTestId("invitation-other_email")).toHaveTextContent(
      "Este convite foi enviado para ana@email.com",
    );
    expect(screen.getByTestId("invitation-continue")).toHaveAttribute("href", "/painel");
  });

  // Intent 261220 (FR4.5): the cookie of the invitation is not touched here; the page is read again.
  it("lets her sign out and go on with the other account, before the way to the panel", async () => {
    const signOut = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, kind: "forbidden", message: "Recarregue a página." })
      .mockResolvedValueOnce({ ok: true, value: null });
    render(
      <AcceptInvitation
        acceptAction={async () => ({ outcome: "other_email", invitedEmail: "ana@email.com" })}
        signOutAction={signOut}
      />,
    );
    const button = await screen.findByTestId("invitation-switch-account");
    expect(button).toHaveTextContent("Sair e entrar com outra conta");
    expectOnlyAccent("invitation-switch-account");
    expect(comesBefore(button, screen.getByTestId("invitation-continue"))).toBe(true);
    expect(screen.getByTestId("invitation-continue")).toHaveTextContent("Ir para o Painel");
    await userEvent.click(button);
    expect(await screen.findByText("Recarregue a página.")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    await userEvent.click(button);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("shows the expired notice and a failure", async () => {
    const { unmount } = render(
      <AcceptInvitation
        acceptAction={async () => ({ outcome: "expired" })}
        signOutAction={signOutAction}
      />,
    );
    expect(await screen.findByTestId("invitation-expired")).toHaveTextContent(
      "Este convite expirou. Peça um novo para quem convidou você.",
    );
    unmount();
    render(
      <AcceptInvitation
        acceptAction={async () => {
          throw new TypeError("Failed to fetch");
        }}
        signOutAction={signOutAction}
      />,
    );
    expect(await screen.findByTestId("invitation-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
  });
});

// Intent 261220 (FR4.1, NFR2): the screen of an open invitation before signing in.
describe("InvitationWelcome", () => {
  it("says who invited, to what, what Orçabeto is and which email to use, with both ways in", () => {
    render(<InvitationWelcome organizerName="Casa" inviterName="Rafa" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Rafa convidou você para Casa",
    );
    expect(screen.getByTestId("invitation-product")).toHaveTextContent(
      "O Orçabeto é um app para cuidar do dinheiro em conjunto",
    );
    expect(screen.getByTestId("invitation-same-email")).toHaveTextContent(
      "Use o mesmo email em que você recebeu o convite.",
    );
    expect(screen.getByRole("link", { name: "Criar conta" })).toHaveAttribute(
      "href",
      "/criar-conta",
    );
    expect(screen.getByRole("link", { name: "Já tenho conta" })).toHaveAttribute("href", "/entrar");
    expectOnlyAccent("invitation-sign-up");
    expect(screen.getByTestId("invitation-welcome")).not.toHaveTextContent("@");
  });
});

describe("InvitationNotice and the banner", () => {
  it("shows an invalid link with the way to sign in", () => {
    render(<InvitationNotice kind="not_found" signedIn={false} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Este convite não vale mais. Peça um novo para quem convidou você.",
    );
    expect(screen.getByTestId("invitation-continue")).toHaveAttribute("href", "/entrar");
    // Intent 261214 (FR6.2): the one way on is the apricot action.
    expectOnlyAccent("invitation-continue");
  });

  it("says who invited and to which organizer (T1)", () => {
    expect(inviteBannerText("Casa", "Rafa")).toBe("Rafa convidou você para Casa");
    expect(inviteBannerText("Casa", null)).toBe("Você foi convidado para Casa");
  });
});
