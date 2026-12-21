// @vitest-environment jsdom
// Intent 261220 (FR1.1 to FR1.7, FR2.1, FR2.2, FR3.5, NFR1, NFR3): the guided steps, in place of the
// welcome of intent 261206 and of work 261209 (FR4.1).
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FirstStepsFacts } from "@/onboarding/domain/first-steps";
import { startingStep } from "@/onboarding/domain/guided-flow";
import { expectOnlyAccent } from "@/testing/sheet-expectations";
import { GuidedSteps, type GuidedStepsProps } from "./GuidedSteps";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace, refresh: vi.fn() }) }));

const NEW: FirstStepsFacts = {
  usageMode: null,
  leftGuidedSteps: false,
  dismissed: false,
  hasIncome: false,
  hasExpense: false,
  organizers: [],
};
const CASA = {
  organizerId: "casa",
  name: "Casa",
  mine: true,
  otherMembers: [],
  invitation: null,
  awaitsMyIncome: false,
};
const done = async () => ({ ok: true as const, value: undefined });
const broken = {
  ok: false as const,
  kind: "unexpected" as const,
  message: "Algo deu errado. Tente de novo.",
  correlationId: "abc-123",
};

function setup(facts = NEW, overrides: Partial<GuidedStepsProps> = {}, passo?: string) {
  const props: GuidedStepsProps = {
    initial: facts,
    start: startingStep(facts, passo),
    currentMonth: "2026-12",
    chooseAction: vi.fn(done),
    createAction: vi.fn(async ({ name }: { name: string }) => ({
      ok: true as const,
      value: { organizerId: "casa", name },
    })),
    inviteAction: vi.fn(async ({ email }: { email: string }) => ({
      ok: true as const,
      value: {
        invitationId: "i-1",
        email,
        resent: false,
        emailSent: true,
        shareUrl: "https://app.local/convite/abc",
        shareText: "Ana convidou você.",
      },
    })),
    incomeAction: vi.fn(done),
    switchAction: vi.fn(done),
    leaveAction: vi.fn(done),
    ...overrides,
  };
  const { rerender } = render(<GuidedSteps {...props} />);
  const again = (next: Partial<GuidedStepsProps>) => rerender(<GuidedSteps {...props} {...next} />);
  return { ...props, again };
}

const title = () => screen.getByRole("heading", { level: 1 });
const step = () => screen.getByTestId("guided-steps").dataset.step;

async function informIncome() {
  await userEvent.click(screen.getByTestId("guided-income"));
  await userEvent.type(await screen.findByTestId("income-source-name-input"), "Salário");
  await userEvent.type(screen.getByTestId("amount-input"), "300000");
  await userEvent.click(screen.getByTestId("income-source-save"));
}

beforeEach(() => {
  // jsdom has no scroll.
  window.scrollTo = vi.fn();
  push.mockClear();
  replace.mockClear();
});

describe("the first screen (FR1.2, FR1.3)", () => {
  it("greets whoever just arrived and asks how she is going to use it, with one highlight", () => {
    setup();
    expect(screen.getByTestId("guided-welcome")).toHaveTextContent("Que bom ter você aqui!");
    expect(title()).toHaveTextContent("Como você vai usar?");
    expect(title()).toHaveClass("type-title");
    expect(screen.getByTestId("guided-position")).toHaveTextContent("Primeiro passo");
    expect(screen.getByRole("button", { name: /^Com outra pessoa/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Só para mim/ })).toBeInTheDocument();
    expectOnlyAccent("usage-shared");
  });

  it("has the kitten playing, as a decoration without a name (intent 261214, FR7.1)", () => {
    setup();
    const kitten = screen.getByTestId("brand-mascot");
    expect(kitten).toHaveAttribute("data-pose", "playing");
    expect(kitten).toHaveAttribute("data-animated", "true");
    expect(kitten).toHaveAttribute("aria-hidden", "true");
  });
});

describe("with another person (FR1.2, FR2.1, FR2.2, FR3, NFR1)", () => {
  it("goes from the question to the invitation in 4 taps and 2 fields, then to the summary", async () => {
    const props = setup();
    let taps = 0;
    const tap = async (testId: string) => {
      taps += 1;
      await userEvent.click(screen.getByTestId(testId));
    };

    await tap("usage-shared");
    expect(await screen.findByText("Passo 2 de 4")).toBeInTheDocument();
    expect(title()).toHaveTextContent("Crie um organizador");
    expect(title()).toHaveFocus();
    expect(screen.getByText(/como “Casa” ou “Viagem”/)).toBeInTheDocument();
    expectOnlyAccent("guided-create");

    await tap("guided-suggestion");
    expect(screen.getByTestId("guided-organizer-name")).toHaveValue("Casa");
    await tap("guided-create");
    expect(props.createAction).toHaveBeenCalledWith({ name: "Casa" });

    expect(await screen.findByText("Passo 3 de 4")).toBeInTheDocument();
    expect(title()).toHaveTextContent("Convide para Casa");
    expect(title()).toHaveFocus();
    expect(screen.getByTestId("invite-explanation")).toBeInTheDocument();
    expectOnlyAccent("invite-send");
    await userEvent.type(screen.getByTestId("invite-email-input"), "beto@exemplo.com");
    await tap("invite-send");
    expect(props.inviteAction).toHaveBeenCalledWith({
      organizerId: "casa",
      email: "beto@exemplo.com",
    });
    expect(await screen.findByTestId("invite-sent")).toHaveTextContent(
      "Convite enviado para beto@exemplo.com",
    );
    expect(taps).toBeLessThanOrEqual(4);
    expectOnlyAccent("guided-continue");

    await userEvent.click(screen.getByTestId("guided-continue"));
    expect(screen.getByTestId("guided-position")).toHaveTextContent("Passo 4 de 4");
    expect(screen.getByTestId("split-explanation")).toBeInTheDocument();
    await informIncome();
    expect(props.incomeAction).toHaveBeenCalledWith({
      name: "Salário",
      defaultCents: 300_000,
      startMonth: "2026-12",
    });

    await waitFor(() => expect(step()).toBe("summary"));
    await waitFor(() => expect(title()).toHaveFocus());
    const states = within(screen.getByTestId("first-steps-list"))
      .getAllByRole("listitem")
      .map((item) => [item.dataset.testid, item.dataset.state]);
    expect(states).toEqual([
      ["first-step-organizer", "done"],
      ["first-step-invite", "waiting"],
      ["first-step-income", "done"],
    ]);
    expect(screen.getByTestId("guided-split-later")).toHaveTextContent(
      "A Divisão aparece quando a outra pessoa entrar.",
    );
    expectOnlyAccent("guided-finish");
    await userEvent.click(screen.getByTestId("guided-finish"));
    expect(props.leaveAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/painel"));
  });

  it("creates only once while the answer is on its way (FR1.6)", async () => {
    let answer: (value: { ok: true; value: { organizerId: string; name: string } }) => void;
    const createAction = vi.fn(
      () =>
        new Promise<{ ok: true; value: { organizerId: string; name: string } }>((resolve) => {
          answer = resolve;
        }),
    );
    setup({ ...NEW, usageMode: "shared" }, { createAction });
    await userEvent.type(screen.getByTestId("guided-organizer-name"), "Viagem{Enter}{Enter}");
    expect(screen.getByTestId("guided-create")).toBeDisabled();
    expect(createAction).toHaveBeenCalledTimes(1);
    answer!({ ok: true, value: { organizerId: "v", name: "Viagem" } });
    await waitFor(() => expect(title()).toHaveTextContent("Convide para Viagem"));
  });

  it("asks for a name by the field, without calling the server", async () => {
    const props = setup({ ...NEW, usageMode: "shared" });
    await userEvent.click(screen.getByTestId("guided-create"));
    expect(screen.getByLabelText("Nome do organizador")).toHaveAccessibleDescription(
      "Dê um nome ao organizador",
    );
    expect(props.createAction).not.toHaveBeenCalled();
  });
});

describe("only for her, skipping and coming back (FR1.4 to FR1.7)", () => {
  it("asks only the income and says what it is for", async () => {
    setup();
    await userEvent.click(screen.getByTestId("usage-solo"));
    expect(await screen.findByText("Passo 2 de 2")).toBeInTheDocument();
    expect(screen.getByTestId("income-solo-text")).toHaveTextContent(
      "para ver quanto sobra no mês",
    );
    expect(screen.queryByTestId("split-explanation")).not.toBeInTheDocument();
  });

  it("skips each step, calls nothing and shows what is missing at the end", async () => {
    const props = setup({ ...NEW, usageMode: "shared" });
    await userEvent.click(screen.getByTestId("guided-skip"));
    // Without an organizer there is nothing to invite to.
    expect(step()).toBe("income");
    await userEvent.click(screen.getByTestId("guided-skip"));
    expect(title()).toHaveTextContent("Por enquanto é isso");
    expect(screen.getByTestId("first-step-organizer")).toHaveTextContent("Falta fazer");
    expect(props.createAction).not.toHaveBeenCalled();
    expect(props.incomeAction).not.toHaveBeenCalled();
  });

  it("goes on from the first step still missing (FR1.6)", () => {
    setup({ ...NEW, usageMode: "shared", organizers: [CASA] });
    expect(step()).toBe("invite");
  });

  it("opens the step of the address, and goes to the panel when nothing is missing", async () => {
    setup({ ...NEW, usageMode: "shared", organizers: [CASA] }, {}, "renda");
    expect(step()).toBe("income");
    setup({ ...NEW, usageMode: "solo", hasIncome: true });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/painel"));
  });

  // Each answer renders the page again: after the last one nothing is missing any more, and the
  // summary must not leave by itself while she reads it.
  it("stays on the summary when the page is read again with nothing missing", async () => {
    const invitation = { email: "beto@exemplo.com", expiresAt: "2026-12-27T15:00:00Z" };
    const facts = { ...NEW, usageMode: "shared" as const, organizers: [{ ...CASA, invitation }] };
    const { again } = setup(facts);
    await informIncome();
    await waitFor(() => expect(step()).toBe("summary"));
    again({ initial: { ...facts, hasIncome: true }, start: null });
    expect(step()).toBe("summary");
    expect(replace).not.toHaveBeenCalled();
  });

  it("leaves by Fazer depois, from any step (FR1.5)", async () => {
    const props = setup();
    await userEvent.click(screen.getByTestId("guided-defer"));
    expect(props.leaveAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/painel"));
  });
});

describe("who was invited (FR4.3, FR4.4)", () => {
  it("only informs the income, and goes on to the Divisão of that organizer", async () => {
    const invited = { ...CASA, mine: false, otherMembers: ["Ana"], awaitsMyIncome: true };
    const props = setup({ ...NEW, organizers: [invited] }, {}, "renda");
    expect(screen.getByTestId("guided-position")).toHaveTextContent("Último passo");
    await informIncome();
    await waitFor(() => expect(step()).toBe("summary"));
    expectOnlyAccent("guided-open-split");
    await userEvent.click(screen.getByTestId("guided-open-split"));
    expect(props.switchAction).toHaveBeenCalledWith({ organizerId: "casa" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/divisao"));
  });
});

describe("failures", () => {
  it("keeps her here with the message, the code and Tentar de novo", async () => {
    const leaveAction = vi
      .fn()
      .mockResolvedValueOnce(broken)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    setup(NEW, { leaveAction });
    await userEvent.click(screen.getByTestId("guided-defer"));
    expect(await screen.findByTestId("guided-error")).toHaveTextContent("Código: abc-123");
    await userEvent.click(screen.getByTestId("guided-retry"));
    await waitFor(() =>
      expect(screen.getByTestId("guided-error")).toHaveTextContent(
        "Algo deu errado. Tente de novo.",
      ),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("stays in the same step when an answer is refused, and goes on when it works", async () => {
    const chooseAction = vi.fn().mockResolvedValueOnce(broken).mockImplementation(done);
    setup(NEW, { chooseAction });
    await userEvent.click(screen.getByTestId("usage-shared"));
    expect(await screen.findByTestId("guided-error")).toBeInTheDocument();
    expect(step()).toBe("usage");
    await userEvent.click(screen.getByTestId("guided-retry"));
    await waitFor(() => expect(step()).toBe("organizer"));
    expect(screen.queryByTestId("guided-error")).not.toBeInTheDocument();
  });
});
