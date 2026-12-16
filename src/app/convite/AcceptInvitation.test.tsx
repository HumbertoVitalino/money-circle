// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { inviteBannerText } from "@/app/(auth)/InviteBanner";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { AcceptInvitation } from "./AcceptInvitation";
import type { AcceptAnswer } from "./invite-handlers";
import { InvitationNotice } from "./InvitationNotice";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/app/_server/organizer-use-cases", () => ({ openInvitationFor: vi.fn() }));
vi.mock("@/platform/auth/next-cookies", () => ({ nextCookieJar: vi.fn() }));

// F5 (BR10.4–BR10.6): the accept screen, the notices and the banner text.
describe("AcceptInvitation", () => {
  it("accepts once on opening and opens the organizer", async () => {
    const acceptAction = vi.fn(async (): Promise<AcceptAnswer> => ({ outcome: "accepted" }));
    render(<AcceptInvitation acceptAction={acceptAction} />);
    expect(screen.getByTestId("invitation-accepting")).toHaveTextContent("Abrindo o convite…");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/painel"));
    expect(acceptAction).toHaveBeenCalledTimes(1);
  });

  it("tells which email the invitation was sent to (BR10.5)", async () => {
    render(
      <AcceptInvitation
        acceptAction={async () => ({ outcome: "other_email", invitedEmail: "ana@email.com" })}
      />,
    );
    expect(await screen.findByTestId("invitation-other_email")).toHaveTextContent(
      "Este convite foi enviado para ana@email.com",
    );
    expect(screen.getByTestId("invitation-continue")).toHaveAttribute("href", "/painel");
  });

  it("shows the expired notice and a failure", async () => {
    const { unmount } = render(
      <AcceptInvitation acceptAction={async () => ({ outcome: "expired" })} />,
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
      />,
    );
    expect(await screen.findByTestId("invitation-error")).toHaveTextContent(
      "Algo deu errado. Tente de novo.",
    );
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
