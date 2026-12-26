// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectScreenTitle } from "@/testing/screen-expectations";
import { comesBefore } from "@/testing/sheet-expectations";
import { profileItems } from "@/ui-kit/extension-registry";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { ProfileScreen, type ProfileScreenProps } from "./ProfileScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Intent 261214, U4 (FR6.1, FR6.2; mockups.md "Perfil e tema"): the person in a card, the registered
// items in another one, "Tema" in three parts, and "Sair" and "Excluir minha conta" under it.
function setup(overrides: Partial<ProfileScreenProps> = {}) {
  const props: ProfileScreenProps = {
    displayName: "Ana Souza",
    email: "ana@exemplo.com.br",
    items: profileItems().filter((item) => item.id !== "account"),
    signOutAction: vi.fn(async () => ({ ok: true as const, value: null })),
    deleteAccountAction: vi.fn(async () => ({ ok: true as const, value: { deleted: true } })),
    ...overrides,
  };
  render(
    <ThemeProvider
      initial="automatic"
      save={vi.fn(async () => ({ ok: true }))}
      formAction={async () => undefined}
    >
      <ProfileScreen {...props} />
    </ThemeProvider>,
  );
  return props;
}

describe("ProfileScreen", () => {
  it("shows the person in a card, with the names of the two lines for a screen reader", () => {
    setup();
    expectScreenTitle("Perfil");
    const details = within(screen.getByTestId("profile-details"));
    expect(details.getAllByRole("term").map((term) => term.textContent)).toEqual(["Nome", "Email"]);
    expect(screen.getByTestId("profile-name")).toHaveTextContent("Ana Souza");
    expect(screen.getByTestId("profile-email")).toHaveTextContent("ana@exemplo.com.br");
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/inicio");
  });

  it("keeps the registered items and their addresses, with an arrow only on the ones that open a screen", () => {
    setup();
    const list = within(screen.getByTestId("profile-items"));
    const screens = {
      income: "/perfil/rendimentos",
      cards: "/cartoes",
      categories: "/perfil/categorias",
      recurring: "/perfil/recorrentes",
      privacy: "/perfil/privacidade",
    };
    for (const [id, href] of Object.entries(screens)) {
      const item = list.getByTestId(`profile-item-${id}`);
      expect(item).toHaveAttribute("href", href);
      expect(item.querySelector('[data-icon="forward"]')).not.toBeNull();
    }
    expect(list.getByTestId("profile-item-export").querySelector("[data-icon]")).toBeNull();
    expect(list.getByTestId("profile-feedback").querySelector("[data-icon]")).toBeNull();
    expect(list.getByRole("radiogroup", { name: "Tema" })).toBeInTheDocument();
  });

  it("puts Sair, outlined, and Excluir minha conta under the list, with nothing in apricot (FR6.2)", () => {
    setup();
    const list = screen.getByTestId("profile-items");
    const signOut = screen.getByTestId("sign-out");
    const remove = screen.getByTestId("delete-account-open");
    expect(list).not.toContainElement(signOut);
    expect(comesBefore(list, signOut)).toBe(true);
    expect(comesBefore(signOut, remove)).toBe(true);
    expect(signOut).toHaveClass("border-foreground", "bg-transparent");
    expect(document.querySelector(".bg-accent")).toBeNull();
  });

  it("signs out from the button and goes to Entrar", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(props.signOutAction).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/entrar");
  });

  it("draws only the items that are registered", () => {
    setup({ items: [], displayName: null });
    expect(screen.queryByTestId("sign-out")).not.toBeInTheDocument();
    expect(screen.queryByTestId("delete-account-open")).not.toBeInTheDocument();
    expect(screen.getByTestId("profile-feedback")).toBeInTheDocument();
    expect(screen.getByTestId("profile-name")).toBeEmptyDOMElement();
  });
});
