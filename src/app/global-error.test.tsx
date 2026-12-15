// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { BRAND_COLORS } from "@/ui-kit/brand/brand-colors";
import { FIXED_COLOR, hasCatName } from "@/ui-kit/brand/brand-scan";
import GlobalError, {
  digestOf,
  GLOBAL_ERROR_PALETTES,
  GLOBAL_ERROR_TEXTS,
  GlobalErrorContent,
  globalErrorCss,
} from "./global-error";

// Intent 261214, U3 (FR8.2, FR13.1; mockups.md "Erro geral"): the page that replaces the whole
// document when the root layout fails.

type Props = { children?: ReactNode; lang?: string };

/** The elements of a tree, depth first (the page has its own <html>, so it is read as a tree). */
function elementsOf(node: ReactNode): ReactElement<Props>[] {
  if (!isValidElement<Props>(node)) return [];
  const children = ([] as ReactNode[]).concat(node.props.children ?? []);
  return [node, ...children.flatMap(elementsOf)];
}

describe("the general error (FR8.2)", () => {
  it("shows the face of the kitten, the title, the sentence and Tentar de novo", async () => {
    const onRetry = vi.fn();
    render(<GlobalErrorContent onRetry={onRetry} />);
    const mascot = screen.getByTestId("brand-mascot");
    expect(mascot).toHaveAttribute("data-pose", "face");
    expect(mascot).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("heading", { level: 1, name: "Algo saiu do lugar." })).toBeVisible();
    expect(screen.getByText("Não foi culpa sua. Tente de novo em instantes.")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows only the opaque code of the error, never its message", () => {
    const error = Object.assign(new Error("relation app.person_private does not exist"), {
      digest: "3817264512",
    });
    const tree = GlobalError({ error, retry: vi.fn() });
    const body = elementsOf(tree).find((element) => element.type === "body")!;
    render(<>{body.props.children}</>);
    expect(screen.getByTestId("global-error-code")).toHaveTextContent("Código: 3817264512");
    expect(document.body).not.toHaveTextContent("person_private");
  });

  it("without a digest shows no code", () => {
    render(<GlobalErrorContent digest={digestOf(new Error("boom"))} onRetry={vi.fn()} />);
    expect(screen.queryByTestId("global-error-code")).not.toBeInTheDocument();
    expect(digestOf(null)).toBeUndefined();
    expect(digestOf({ digest: 42 })).toBeUndefined();
    expect(digestOf({ digest: "" })).toBeUndefined();
    expect(digestOf({ digest: "abc" })).toBe("abc");
  });

  it("brings its own document in Portuguese, with its own styles and the retry of Next", async () => {
    const retry = vi.fn();
    const tree = GlobalError({ error: new Error("x"), retry });
    const elements = elementsOf(tree);
    expect(tree.type).toBe("html");
    expect(tree.props.lang).toBe("pt-BR");
    expect(elements.some((element) => element.type === "body")).toBe(true);
    const style = elements.find((element) => element.type === "style")!;
    expect(style.props.children).toBe(globalErrorCss());
    const content = elements.find((element) => element.type === GlobalErrorContent)!;
    expect((content.props as unknown as { onRetry: () => void }).onRetry).toBe(retry);
  });

  it("follows the device theme with both palettes of the brand file and the system font", () => {
    const css = globalErrorCss();
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    for (const palette of Object.values(GLOBAL_ERROR_PALETTES)) {
      for (const colour of Object.values(palette)) {
        expect(Object.values(BRAND_COLORS)).toContain(colour);
        expect(css).toContain(colour);
      }
    }
    expect(GLOBAL_ERROR_PALETTES.light.background).toBe(BRAND_COLORS["cream-50"]);
    expect(GLOBAL_ERROR_PALETTES.dark.background).toBe(BRAND_COLORS["night-950"]);
    expect(css).toContain("system-ui");
    expect(css).not.toMatch(/var\(--font-/);
    // The blink of the kitten only for who did not ask for less motion.
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.mascot-blink/);
  });

  it("writes no colour by hand and never names the kitten", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(join(process.cwd(), "src", "app", "global-error.tsx"), "utf8");
    expect(FIXED_COLOR.test(source)).toBe(false);
    for (const text of Object.values(GLOBAL_ERROR_TEXTS)) expect(hasCatName(text)).toBe(false);
    expect(hasCatName(source)).toBe(false);
  });
});
