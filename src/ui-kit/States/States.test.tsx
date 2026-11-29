// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/ui-kit/Button/Button";
import { profileItems, visibleTabs } from "@/ui-kit/extension-registry";
import { Toast } from "@/ui-kit/Toast/Toast";
import { EmptyState, ErrorState, LoadingRows } from "./States";

describe("states (FR10.3)", () => {
  it("empty brings the sentence and the action", () => {
    render(<EmptyState>Nenhum lançamento ainda. Toque em + para registrar o primeiro.</EmptyState>);
    expect(screen.getByTestId("empty-state")).toHaveTextContent(
      "Nenhum lançamento ainda. Toque em + para registrar o primeiro.",
    );
  });

  it("loading shows 3 rows shaped like the list and is announced", () => {
    render(<LoadingRows />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status.querySelectorAll("[aria-hidden='true']")).toHaveLength(3);
  });

  it("error says it could not load and retries", async () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} detail="Código: x" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar.");
    expect(screen.getByText("Código: x")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("toast and button", () => {
  it("announces the toast politely and closes it after 5 s", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast message="Gasto registrado." onDismiss={onDismiss} />);
    expect(screen.getByTestId("toast")).toHaveTextContent("Gasto registrado.");
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("renders the primary and the gold variants with button type by default", () => {
    render(
      <>
        <Button>Registrar</Button>
        <Button variant="gold">Premium</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveClass("bg-primary");
    expect(screen.getByRole("button", { name: "Premium" }).className).toContain("bg-(--ink-900)");
  });
});

describe("extension points (contract 8)", () => {
  it("registers the Lançamentos tab and the profile items", () => {
    expect(
      visibleTabs({ organizerKind: "personal", activeMemberCount: 1 }).map((t) => t.label),
    ).toEqual(["Lançamentos"]);
    expect(profileItems()).toEqual([
      { id: "account", label: "Nome e email", order: 10, href: "/perfil" },
      // U2
      { id: "categories", label: "Categorias", order: 40, href: "/perfil/categorias" },
    ]);
  });
});
