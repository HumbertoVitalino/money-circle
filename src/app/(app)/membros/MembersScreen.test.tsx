// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MembersView } from "@/organizers/application/members";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { expectOnlyAccent, expectOnSheet } from "@/testing/sheet-expectations";
import { MembersScreen, type MembersScreenProps } from "./MembersScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const LINK = { shareUrl: "https://app.local/convite/abc", shareText: "Ana convidou você." };

function view(overrides: Partial<MembersView> = {}): MembersView {
  return {
    organizerId: ORGANIZER,
    organizerName: "Casa",
    myRole: "owner",
    members: [
      {
        membershipId: "m-ana",
        displayName: "Ana",
        role: "owner",
        joinedAt: "2026-11-01T12:00:00Z",
        isMe: true,
      },
      {
        membershipId: "m-beto",
        displayName: "Beto",
        role: "member",
        joinedAt: "2026-11-02T12:00:00Z",
        isMe: false,
      },
    ],
    invitations: [
      {
        invitationId: "i-1",
        email: "caio@email.com",
        sentAt: "2026-11-20T15:00:00Z",
        expiresAt: "2026-11-27T15:00:00Z",
      },
    ],
    deleteImpact: { transactionCount: 42, memberCount: 1 },
    ...overrides,
  };
}

function setup(overrides: Partial<MembersScreenProps> = {}, data = view()) {
  const props: MembersScreenProps = {
    view: data,
    inviteAction: vi.fn(async () => ({
      ok: true as const,
      value: {
        invitationId: "i-2",
        email: "dani@email.com",
        resent: false,
        emailSent: true,
        ...LINK,
      },
    })),
    resendAction: vi.fn(async () => ({
      ok: true as const,
      value: {
        invitationId: "i-1",
        email: "caio@email.com",
        resent: true,
        emailSent: true,
        ...LINK,
      },
    })),
    cancelAction: vi.fn(async () => ({ ok: true as const, value: { invitationId: "i-1" } })),
    removeAction: vi.fn(async () => ({ ok: true as const, value: { membershipId: "m-beto" } })),
    leaveAction: vi.fn(async () => ({ ok: true as const, value: undefined })),
    deleteAction: vi.fn(async () => ({ ok: true as const, value: { organizerId: ORGANIZER } })),
    ...overrides,
  };
  render(<MembersScreen {...props} />);
  return props;
}

describe("MembersScreen (T12)", () => {
  it("intent 261214: has one h1, Membros, with and without the switcher, and one apricot action (FR6.1, FR6.2)", () => {
    setup();
    expectScreenTitle("Membros");
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Casa");
    expectOnlyAccent("invite-button");
    cleanup();
    setup({ switcher: <button>Casa</button> });
    expectScreenTitle("Membros");
    expect(screen.queryByTestId("organizer-name")).not.toBeInTheDocument();
  });

  it("shows the sentence, the members by joining date and the pending invitation with its dates", () => {
    setup();
    expect(screen.getByTestId("members-sentence")).toHaveTextContent(
      "Você e Beto estão neste organizador.",
    );
    const rows = within(screen.getByTestId("members-list")).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Ana (você)"),
      expect.stringContaining("Beto"),
    ]);
    expect(screen.getByTestId("invitation-row-caio@email.com")).toHaveTextContent(
      "convite enviado em 20/11, expira em 27/11",
    );
    expect(screen.getByTestId("tab-members")).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("tab-transactions")).toHaveAttribute("href", "/inicio");
  });

  it("shows the owner Remover and Apagar, and a member only Sair (BR11.1)", () => {
    setup();
    expect(screen.getByTestId("member-remove-Beto")).toBeInTheDocument();
    expect(screen.queryByTestId("member-remove-Ana")).not.toBeInTheDocument();
    expect(screen.getByTestId("delete-organizer")).toBeInTheDocument();
    expect(screen.queryByTestId("leave-organizer")).not.toBeInTheDocument();
  });

  it("gives a member only the leave option", () => {
    setup(
      {},
      view({
        myRole: "member",
        deleteImpact: null,
        members: view().members.map((m) => ({ ...m, isMe: m.displayName === "Beto" })),
      }),
    );
    expect(screen.queryByTestId("member-remove-Ana")).not.toBeInTheDocument();
    expect(screen.queryByTestId("delete-organizer")).not.toBeInTheDocument();
    expect(screen.getByTestId("leave-organizer")).toBeInTheDocument();
    expect(screen.getByTestId("invite-button")).toBeInTheDocument();
  });

  it("lists 50 members without cutting any (NFR10.8)", () => {
    const members = Array.from({ length: 50 }, (_, i) => ({
      membershipId: `m-${i}`,
      displayName: `Membro ${i}`,
      role: i === 0 ? ("owner" as const) : ("member" as const),
      joinedAt: "2026-11-01T12:00:00Z",
      isMe: i === 0,
    }));
    setup({}, view({ members }));
    expect(within(screen.getByTestId("members-list")).getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByTestId("members-sentence")).toHaveTextContent(
      "Membro 48 e Membro 49 estão neste organizador.",
    );
  });

  it("asks before deleting, with the count, and goes back home (BR12.1)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("delete-organizer"));
    const dialog = await screen.findByRole("alertdialog", { name: "Apagar Casa?" });
    expect(dialog).toHaveTextContent("Isso apaga 42 lançamentos e tira o acesso de 1 membro.");
    await userEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    await waitFor(() =>
      expect(props.deleteAction).toHaveBeenCalledWith({ organizerId: ORGANIZER }),
    );
    expect(push).toHaveBeenCalledWith("/inicio");
  });

  it("asks before removing and leaving, with the texts of F6 and F7", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("member-remove-Beto"));
    expect(await screen.findByRole("alertdialog", { name: "Remover Beto?" })).toHaveTextContent(
      "Beto deixa de ver Casa. Os lançamentos dela continuam, como ex-membro.",
    );
    await userEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    await waitFor(() =>
      expect(props.removeAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        membershipId: "m-beto",
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent(
      "Beto não participa mais deste organizador.",
    );
  });

  it("shows a refused action inside the dialog", async () => {
    setup(
      {
        leaveAction: vi.fn(async () => ({
          ok: false as const,
          kind: "forbidden" as const,
          message: "Para sair, apague o organizador.",
        })),
      },
      view({ myRole: "member", deleteImpact: null }),
    );
    await userEvent.click(screen.getByTestId("leave-organizer"));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Você deixa de ver Casa. Os lançamentos que você fez continuam lá, como ex-membro.",
    );
    await userEvent.click(screen.getByTestId("confirm-dialog-confirm"));
    expect(await screen.findByTestId("confirm-dialog-error")).toHaveTextContent(
      "Para sair, apague o organizador.",
    );
  });

  it("invites by email and confirms it with the link to share (BR10.1; 261220, FR3.2)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("invite-button"));
    await userEvent.type(await screen.findByTestId("invite-email-input"), "dani@email.com");
    await userEvent.click(screen.getByTestId("invite-send"));
    await waitFor(() =>
      expect(props.inviteAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        email: "dani@email.com",
      }),
    );
    expect(await screen.findByTestId("invite-sent")).toHaveTextContent(
      "Convite enviado para dani@email.com",
    );
    expect(screen.getByTestId("invite-share")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("invite-done"));
    await waitFor(() => expect(screen.queryByTestId("invite-dialog")).not.toBeInTheDocument());
  });

  // Intent 261214, U4 (FR6.5): the invitation is the common Sheet.
  it("invites on the common Sheet, level 0, with Enviar convite in apricot at its foot", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("invite-button"));
    await screen.findByTestId("invite-dialog");
    expectOnSheet({
      name: "Convidar alguém",
      testId: "invite-dialog",
      level: 0,
      action: "invite-send",
    });
    expect(screen.getByLabelText("Email")).toHaveFocus();
    // The button is outside the form, at the foot: Enter in the field still sends it.
    await userEvent.type(screen.getByLabelText("Email"), "dani@email.com{Enter}");
    await waitFor(() => expect(props.inviteAction).toHaveBeenCalledTimes(1));
  });

  it("closes the invitation without sending and gives the focus back to the button", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("invite-button"));
    await userEvent.click(await screen.findByTestId("invite-dialog-close"));
    await waitFor(() => expect(screen.queryByTestId("invite-dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("invite-button")).toHaveFocus();
    expect(props.inviteAction).not.toHaveBeenCalled();
  });

  it("validates the email and keeps it after a refusal", async () => {
    const props = setup({
      inviteAction: vi.fn(async () => ({
        ok: false as const,
        kind: "conflict" as const,
        message: "beto@email.com já participa deste organizador",
      })),
    });
    await userEvent.click(screen.getByTestId("invite-button"));
    await userEvent.click(await screen.findByTestId("invite-send"));
    expect(screen.getByText("Informe um email válido")).toBeInTheDocument();
    expect(props.inviteAction).not.toHaveBeenCalled();
    await userEvent.type(screen.getByTestId("invite-email-input"), "beto@email.com");
    await userEvent.click(screen.getByTestId("invite-send"));
    expect(
      await screen.findByText("beto@email.com já participa deste organizador"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("invite-email-input")).toHaveValue("beto@email.com");
  });

  it("says when the email did not go out and offers Reenviar (BR10.7)", async () => {
    const props = setup({
      inviteAction: vi.fn(async () => ({
        ok: true as const,
        value: {
          invitationId: "i-2",
          email: "dani@email.com",
          resent: false,
          emailSent: false,
          ...LINK,
        },
      })),
    });
    await userEvent.click(screen.getByTestId("invite-button"));
    await userEvent.type(await screen.findByTestId("invite-email-input"), "dani@email.com");
    await userEvent.click(screen.getByTestId("invite-send"));
    expect(await screen.findByTestId("invite-email-failed")).toHaveTextContent(
      "O convite foi criado, mas o email não foi enviado. Tente reenviar.",
    );
    await userEvent.click(screen.getByTestId("invite-done"));
    await userEvent.click(screen.getByTestId("invite-email-failed-resend"));
    await waitFor(() =>
      expect(props.resendAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        invitationId: "i-2",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("invite-email-failed")).not.toBeInTheDocument(),
    );
    // Intent 261220 (FR3.6): the resending ends in the same result, with the new link.
    expect(screen.getByTestId("invite-sent")).toHaveTextContent(
      "Convite enviado para caio@email.com",
    );
    expect(screen.getByTestId("invite-old-link")).toHaveTextContent(
      "O link anterior deixou de valer. Use este novo.",
    );
  });

  it("resends and cancels a pending invitation, and shows a refusal", async () => {
    const props = setup({
      resendAction: vi.fn(async () => ({
        ok: false as const,
        kind: "rate_limited" as const,
        message: "Espere alguns minutos para reenviar.",
      })),
    });
    await userEvent.click(screen.getByTestId("invitation-resend-caio@email.com"));
    expect(await screen.findByTestId("members-error")).toHaveTextContent(
      "Espere alguns minutos para reenviar.",
    );
    await userEvent.click(screen.getByTestId("invitation-cancel-caio@email.com"));
    await waitFor(() =>
      expect(props.cancelAction).toHaveBeenCalledWith({
        organizerId: ORGANIZER,
        invitationId: "i-1",
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Convite cancelado.");
  });
});
