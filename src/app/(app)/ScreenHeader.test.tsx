// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { BackLink } from "./PanelLink";
import { ScreenError } from "./ScreenError";
import { OrganizerHeader, ScreenHeader } from "./ScreenHeader";
import { ScreenLoading } from "./ScreenLoading";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Intent 261214, U4 (FR6.1, FR7.2): the header, the failure and the loading of the screens.
describe("ScreenHeader", () => {
  it("writes the title as the only h1, with the theme button beside it", () => {
    render(
      <ThemeProvider
        initial="light"
        save={vi.fn(async () => ({ ok: true }))}
        formAction={vi.fn(async () => undefined)}
      >
        <ScreenHeader title="Pendências" />
      </ThemeProvider>,
    );
    expectScreenTitle("Pendências");
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();
    expect(screen.queryByTestId("profile-link")).not.toBeInTheDocument();
    expect(screen.getByTestId("screen-title")).not.toHaveAttribute("tabindex");
  });

  it("lets the title take the focus when the screen asks for it", () => {
    const ref: { current: HTMLHeadingElement | null } = { current: null };
    render(<ScreenHeader title="Pendências" titleRef={ref} />);
    ref.current?.focus();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
});

describe("OrganizerHeader", () => {
  it("keeps one h1 and names the organizer under it, without the switcher", () => {
    render(<OrganizerHeader title="Resumo" organizerName="Casa" />);
    expectScreenTitle("Resumo");
    expect(screen.getByTestId("organizer-name")).toHaveTextContent("Casa");
    expect(screen.getByTestId("profile-link")).toHaveAccessibleName("Perfil");
  });

  it("keeps the h1 and shows the switcher in place of the name", () => {
    render(
      <OrganizerHeader title="Resumo" organizerName="Casa" switcher={<button>Trocar</button>} />,
    );
    expectScreenTitle("Resumo");
    expect(screen.getByRole("button", { name: "Trocar" })).toBeInTheDocument();
    expect(screen.queryByTestId("organizer-name")).not.toBeInTheDocument();
  });
});

describe("ScreenError", () => {
  it("keeps the title and shows the message, the code and the retry", async () => {
    const retry = vi.fn();
    render(
      <ScreenError
        title="Resumo"
        error={{ digest: "d-1" }}
        retry={retry}
        message="Não foi possível carregar."
        testId="x-error"
      />,
    );
    expectScreenTitle("Resumo");
    expect(screen.getByTestId("x-error")).toHaveTextContent("Não foi possível carregar.");
    expect(screen.getByTestId("error-state")).toHaveTextContent("Código: d-1");
    await userEvent.click(screen.getByTestId("retry-button"));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows no code when the error has none", () => {
    render(<ScreenError title="Resumo" error={new Error("x")} retry={vi.fn()} />);
    expect(screen.queryByText(/Código/)).not.toBeInTheDocument();
  });
});

describe("ScreenLoading", () => {
  it("keeps the title and draws as many rows as asked, with every pulse still under reduced motion", () => {
    render(<ScreenLoading title="Resumo" organizer filters card rows={2} testId="x-loading" />);
    expectScreenTitle("Resumo");
    const shapes = screen.getByTestId("x-loading").querySelectorAll(".animate-pulse");
    expect(shapes.length).toBeGreaterThan(8);
    for (const shape of shapes) expect(shape).toHaveClass("motion-reduce:animate-none");
  });

  it("draws only the rows when the screen has nothing else", () => {
    render(<ScreenLoading title="Pendências" rows={2} testId="x-loading" />);
    expect(screen.getByTestId("x-loading").querySelectorAll(".animate-pulse")).toHaveLength(8);
  });
});

describe("BackLink", () => {
  it("is a 44 px tall link with the place it goes back to", () => {
    render(<BackLink href="/cartoes" label="Cartões" testId="back-link" />);
    const link = screen.getByRole("link", { name: "Cartões" });
    expect(link).toHaveAttribute("href", "/cartoes");
    expect(link).toHaveClass("min-h-11", "text-accent-ink");
  });

  it("takes a longer name when the visible text does not say where it goes", () => {
    render(
      <BackLink href="/inicio" label="Casa" ariaLabel="Voltar para Casa" testId="back-link" />,
    );
    expect(screen.getByRole("link", { name: "Voltar para Casa" })).toHaveTextContent("Casa");
  });

  it("stays on top while the screen loads and when it fails", () => {
    const back = <BackLink href="/perfil" label="Perfil" testId="back-link" />;
    const { unmount } = render(<ScreenLoading title="Rendimentos" back={back} />);
    expectScreenTitle("Rendimentos");
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/perfil");
    unmount();
    render(<ScreenError title="Rendimentos" error={null} retry={vi.fn()} back={back} />);
    expectScreenTitle("Rendimentos");
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/perfil");
  });
});
