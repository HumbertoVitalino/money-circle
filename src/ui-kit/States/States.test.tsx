// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/ui-kit/Button/Button";
import {
  formSections,
  profileItems,
  transactionMarks,
  visibleTabs,
} from "@/ui-kit/extension-registry";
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

  it("renders the primary and the secondary variants with button type by default", () => {
    render(
      <>
        <Button>Registrar</Button>
        <Button variant="secondary">Fechar</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "Registrar" })).toHaveClass("bg-primary");
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveClass("bg-secondary");
  });

  it("renders the apricot call to action (intent 261214, FR1.4)", () => {
    render(<Button variant="accent">Lançar</Button>);
    const button = screen.getByRole("button", { name: "Lançar" });
    expect(button).toHaveClass("bg-accent", "text-accent-foreground");
    expect(button).not.toHaveClass("bg-primary");
  });
});

describe("extension points (contract 8)", () => {
  it("registers the Lançamentos and Resumo tabs and the profile items", () => {
    expect(
      visibleTabs({ organizerKind: "personal", activeMemberCount: 1 }).map((t) => t.label),
    ).toEqual(["Lançamentos", "Resumo"]);
    // U5 (T7): Resumo in every organizer, before Membros. U6 (T8): Divisão only with 2 or more
    // active members of a shared organizer (BR20.1, FR8.9).
    expect(
      visibleTabs({ organizerKind: "shared", activeMemberCount: 2 }).map((t) => t.label),
    ).toEqual(["Lançamentos", "Resumo", "Divisão", "Membros"]);
    expect(
      visibleTabs({ organizerKind: "shared", activeMemberCount: 1 }).map((t) => t.label),
    ).toEqual(["Lançamentos", "Resumo", "Membros"]);
    expect(profileItems()).toEqual([
      { id: "account", label: "Nome e email", order: 10, href: "/perfil" },
      // Intent 261206, U1 (R3): the person's own income
      { id: "income", label: "Rendimentos", order: 15, href: "/perfil/rendimentos" },
      // U5: the first item of the profile (T13)
      {
        id: "export",
        label: "Exportar meus dados (CSV)",
        order: 20,
        href: "/perfil/exportar",
      },
      // U4, in the order of mockups.md (T13)
      { id: "cards", label: "Cartões", order: 30, href: "/cartoes" },
      // U2
      { id: "categories", label: "Categorias", order: 40, href: "/perfil/categorias" },
      // U4
      {
        id: "recurring",
        label: "Lançamentos recorrentes",
        order: 50,
        href: "/perfil/recorrentes",
      },
      // U7 (F7): Tema, Privacidade e dados, Sair and the destructive Excluir minha conta
      { id: "theme", label: "Tema", order: 60, href: "/perfil#tema" },
      {
        id: "privacy",
        label: "Privacidade e dados",
        order: 70,
        href: "/perfil/privacidade",
      },
      { id: "sign-out", label: "Sair", order: 80, href: "/perfil#sair" },
      {
        id: "delete-account",
        label: "Excluir minha conta",
        order: 90,
        href: "/perfil#excluir",
        destructive: true,
      },
    ]);
  });

  it("registers the U4 marks and form sections (T5, T4, T6)", () => {
    expect(transactionMarks({ recurring: true, installment: null, ownership: null })).toEqual([
      "recorrente",
    ]);
    expect(
      transactionMarks({
        recurring: false,
        installment: { number: 3, count: 10 },
        ownership: null,
      }),
    ).toEqual(["3/10"]);
    expect(transactionMarks({ recurring: false, installment: null, ownership: null })).toEqual([]);
    const ctx = { organizerKind: "personal" as const, activeMemberCount: 1 };
    expect(formSections({ ...ctx, mode: "create" }).map((s) => s.id)).toEqual([
      "description",
      "recurring",
      "installments",
    ]);
    expect(formSections({ ...ctx, mode: "edit" }).map((s) => s.id)).toEqual(["description"]);
  });

  it("intent 261206 U3: registers the ownership mark from the viewer's point of view and the section in every shared organizer (BR1.1, BR1.6, BR7.3)", () => {
    const none = { recurring: false, installment: null };
    const row = {
      ownership: "split" as const,
      authorMembershipId: "m-ana",
      ownerMembershipId: null,
      confirmationStatus: null,
      confirmationRevision: 0,
      ownerEnded: false,
      authorName: "Ana",
      ownerName: null,
      viewerMembershipId: "m-rafa",
    };
    // Dividida has no mark (BR7.3).
    expect(transactionMarks({ ...none, ownership: row })).toEqual([]);
    expect(transactionMarks({ ...none, ownership: { ...row, ownership: "author" } })).toEqual([
      "Só de Ana",
    ]);
    const pending = {
      ...row,
      ownership: "member" as const,
      ownerMembershipId: "m-rafa",
      ownerName: "Rafa",
      confirmationStatus: "pending" as const,
    };
    expect(transactionMarks({ recurring: true, installment: null, ownership: pending })).toEqual([
      "recorrente",
      "aguardando sua confirmação",
    ]);
    expect(
      transactionMarks({ ...none, ownership: { ...pending, viewerMembershipId: "m-ana" } }),
    ).toEqual(["aguardando confirmação de Rafa"]);
    const shared = { organizerKind: "shared" as const, activeMemberCount: 2 };
    expect(formSections({ ...shared, mode: "create" }).map((s) => s.id)).toEqual([
      "description",
      "recurring",
      "installments",
      "ownership",
    ]);
    expect(formSections({ ...shared, mode: "edit" }).map((s) => s.id)).toEqual([
      "description",
      "ownership",
    ]);
    // BR1.6: with one active member, "De quem é" stays (Dividida and Só minha).
    expect(
      formSections({ ...shared, activeMemberCount: 1, mode: "create" }).map((s) => s.id),
    ).toContain("ownership");
    expect(
      formSections({ organizerKind: "personal", activeMemberCount: 1, mode: "create" }).map(
        (s) => s.id,
      ),
    ).not.toContain("ownership");
  });
});
