// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MyShareList, type MyShareRow, orderShareRows } from "./MyShareList";

// Intent 261206, U4 (R1, F4.5, BR5.2): "Gastos por organizador" with her part and the Soma.
const row = (name: string | null, cents: number, extra: Partial<MyShareRow> = {}): MyShareRow => ({
  organizerId: `o-${name ?? "gone"}`,
  name,
  myShareCents: cents,
  left: false,
  partial: false,
  ...extra,
});

describe("MyShareList", () => {
  it("lists her part by organizer, largest first, and the Soma (BR5.2)", () => {
    render(
      <MyShareList
        rows={[row("Pessoal", 110_000), row("Casa", 172_000)]}
        totalCents={282_000}
        onOpen={vi.fn()}
      />,
    );
    const rows = screen.getAllByTestId("my-share-row");
    // formatBRL separates "R$" with a no-break space.
    expect(rows.map((r) => r.textContent?.replace(/\s/g, " "))).toEqual([
      "Casa minha parte R$ 1.720,00 Abrir organizador",
      "Pessoal minha parte R$ 1.100,00 Abrir organizador",
    ]);
    expect(screen.getByTestId("my-share-total")).toHaveTextContent("SomaR$ 2.820,00");
    expect(screen.queryByTestId("my-share-toggle")).not.toBeInTheDocument();
  });

  it("names a left organizer generically and does not open it (BR3.3); a partial one says so", () => {
    render(
      <MyShareList
        rows={[row(null, 5_000, { left: true }), row("Casa", 4_000, { partial: true })]}
        totalCents={9_000}
        onOpen={vi.fn()}
      />,
    );
    const [left, casa] = screen.getAllByTestId("my-share-row");
    expect(left).toHaveTextContent("Organizador que você deixou (você saiu)");
    expect(within(left!).queryByRole("button")).not.toBeInTheDocument();
    expect(casa).toHaveTextContent("minha parte (parcial)");
    // The name is the visible text plus "Abrir organizador" (WCAG 2.5.3).
    expect(screen.getByTestId("my-share-open-Casa")).not.toHaveAttribute("aria-label");
    expect(screen.getByTestId("my-share-open-Casa")).toHaveAccessibleName(
      /^Casa minha parte \(parcial\) R\$\s40,00 Abrir organizador$/,
    );
  });

  it("shows the arrow of the brand only on the organizers that open (intent 261214, FR3.4)", () => {
    render(
      <MyShareList
        rows={[row(null, 5_000, { left: true }), row("Casa", 4_000)]}
        totalCents={9_000}
        onOpen={vi.fn()}
      />,
    );
    const [left, casa] = screen.getAllByTestId("my-share-row");
    expect(left!.querySelector("svg")).toBeNull();
    expect(casa!.querySelector("svg")).toHaveAttribute("data-icon", "forward");
    expect(casa!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("opens an organizer and shows the message when it could not", async () => {
    const onOpen = vi.fn().mockResolvedValueOnce("Organizador não encontrado.");
    render(<MyShareList rows={[row("Casa", 1_000)]} totalCents={1_000} onOpen={onOpen} />);
    await userEvent.click(screen.getByTestId("my-share-open-Casa"));
    expect(onOpen).toHaveBeenCalledWith("o-Casa");
    expect(await screen.findByRole("alert")).toHaveTextContent("Organizador não encontrado.");
  });

  it("shows the 5 largest and [Ver todos] (R1 Muitos itens)", async () => {
    const rows = ["A", "B", "C", "D", "E", "F", "G"].map((n, i) => row(n, (i + 1) * 100));
    render(<MyShareList rows={rows} totalCents={2_800} />);
    expect(screen.getAllByTestId("my-share-row")).toHaveLength(5);
    const toggle = screen.getByTestId("my-share-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await waitFor(() => expect(screen.getAllByTestId("my-share-row")).toHaveLength(7));
    expect(toggle).toHaveTextContent("Ver menos");
  });

  it("orders ties by name in pt-BR", () => {
    expect(
      orderShareRows([row("Viagem", 1), row("Árvore", 1), row(null, 1)]).map((r) => r.name),
    ).toEqual(["Árvore", null, "Viagem"]);
  });
});
