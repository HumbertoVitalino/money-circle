// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { JoinedScreen, whoIsThere } from "./JoinedScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const CASA = { organizerId: "casa", name: "Casa", otherMembers: ["Ana"], hasIncome: false };
const open = () => vi.fn(async () => ({ ok: true as const, value: undefined }));

// Intent 261220 (FR4.3, NFR1): the confirmation of who accepted an invitation.
describe("JoinedScreen", () => {
  beforeEach(() => push.mockClear());

  it("confirms where she is, who is there, what is seen by all and what is only hers", () => {
    render(<JoinedScreen organizer={CASA} switchAction={open()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Você entrou em Casa");
    expect(screen.getByTestId("joined-members")).toHaveTextContent("Ana já está aqui.");
    expect(screen.getByTestId("joined-shared")).toHaveTextContent("Os gastos deste organizador");
    expect(screen.getByTestId("joined-private")).toHaveTextContent("Seu organizador Pessoal");
    expect(screen.getByTestId("split-explanation")).toBeInTheDocument();
    expect(screen.getByTestId("joined-income")).toHaveAttribute("href", "/boas-vindas?passo=renda");
    expectOnlyAccent("joined-income");
  });

  it("shows the organizer in one tap (NFR1)", async () => {
    const switchAction = open();
    render(<JoinedScreen organizer={CASA} switchAction={switchAction} />);
    await userEvent.click(screen.getByTestId("joined-open"));
    expect(switchAction).toHaveBeenCalledWith({ organizerId: "casa" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/inicio"));
  });

  it("leads whoever already has an income to the Divisão, and says when it fails", async () => {
    const switchAction = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, kind: "unexpected", message: "Algo deu errado." })
      .mockResolvedValueOnce({ ok: true, value: undefined });
    render(<JoinedScreen organizer={{ ...CASA, hasIncome: true }} switchAction={switchAction} />);
    expect(screen.queryByTestId("joined-income")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("joined-split"));
    expect(await screen.findByTestId("joined-split-error")).toHaveTextContent("Algo deu errado.");
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("joined-split"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/divisao"));
  });

  it("names everyone who is there", () => {
    expect(whoIsThere(["Ana", "Beto", "Caio"])).toBe("Ana, Beto e Caio já estão aqui.");
    expect(whoIsThere([])).toBe("Por enquanto, só você está aqui.");
  });
});
