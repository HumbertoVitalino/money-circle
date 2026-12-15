// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getIdentity } from "@/platform/auth/identity";
import { writeLog } from "@/platform/log/logger";
import { hasCatName } from "@/ui-kit/brand/brand-scan";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import NotFound, { BACK_TO_PANEL, BACK_TO_START, metadata, NOT_FOUND_TEXTS } from "./not-found";

// Intent 261214, U3 (FR8.1, FR4.3, FR13.1; mockups.md "Página não encontrada").
vi.mock("@/platform/auth/identity", () => ({ getIdentity: vi.fn() }));
vi.mock("@/platform/auth/next-cookies", () => ({
  nextCookieJar: vi.fn(async () => ({ getAll: () => [], set: () => {} })),
}));
vi.mock("@/app/_server/request", () => ({
  requestMeta: vi.fn(async () => ({
    origin: null,
    address: "127.0.0.1",
    correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
  })),
}));
vi.mock("@/platform/log/logger", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/platform/log/logger")>()),
  writeLog: vi.fn(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const IDENTITY = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};

async function renderPage() {
  const page = await NotFound();
  return render(
    <ThemeProvider initial="light" save={vi.fn(async () => ({ ok: true }))} formAction={vi.fn()}>
      {page}
    </ThemeProvider>,
  );
}

beforeEach(() => {
  vi.mocked(getIdentity).mockResolvedValue(null);
});
afterEach(() => vi.clearAllMocks());

describe("the page not found (FR8.1)", () => {
  it("shows the curious kitten, hidden from screen readers, the title and the sentence", async () => {
    await renderPage();
    const mascot = screen.getByTestId("brand-mascot");
    expect(mascot).toHaveAttribute("data-pose", "curious");
    expect(mascot).toHaveAttribute("aria-hidden", "true");
    expect(
      screen.getByRole("heading", { level: 1, name: "Essa página não existe." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Talvez ela tenha mudado de lugar. Vamos voltar para um caminho conhecido."),
    ).toBeInTheDocument();
  });

  it("with a session, goes back to the Painel", async () => {
    vi.mocked(getIdentity).mockResolvedValue(IDENTITY);
    await renderPage();
    const back = screen.getByRole("link", { name: "Voltar para o Painel" });
    expect(back).toHaveAttribute("href", "/painel");
    expect(screen.queryByRole("link", { name: "Ir para o início" })).not.toBeInTheDocument();
  });

  it("without a session, goes to the start", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: "Ir para o início" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Voltar para o Painel" })).not.toBeInTheDocument();
  });

  it("when the session cannot be read, goes to the start and logs only the type of the failure", async () => {
    vi.mocked(getIdentity).mockRejectedValue(new TypeError("fetch failed for ana@exemplo.com"));
    await renderPage();
    expect(screen.getByTestId("not-found-back")).toHaveAttribute("href", BACK_TO_START.href);
    expect(writeLog).toHaveBeenCalledTimes(1);
    const entry = vi.mocked(writeLog).mock.calls[0]![0];
    expect(entry).toMatchObject({
      level: "warn",
      route: "page:not-found",
      outcome: "unexpected",
      errorType: "TypeError",
      correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
    });
    expect(JSON.stringify(entry)).not.toContain("ana@exemplo.com");
  });

  it("has the theme button at the top and one apricot action (FR4.3, FR6.2)", async () => {
    await renderPage();
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar tema escuro" })).toBeInTheDocument();
    expect(screen.getByTestId("not-found-back")).toHaveClass("bg-accent");
  });

  it("is kept out of search engines and never names the kitten", async () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toBe("Página não encontrada · Orçabeto");
    const { container } = await renderPage();
    expect(hasCatName(container.innerHTML)).toBe(false);
    for (const text of [
      ...Object.values(NOT_FOUND_TEXTS),
      BACK_TO_PANEL.label,
      BACK_TO_START.label,
    ]) {
      expect(hasCatName(text), text).toBe(false);
    }
  });
});
