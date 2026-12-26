// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RecurringItem } from "@/ledger/application/manage-recurring";
import { expectEmptyList, expectScreenTitle } from "@/testing/screen-expectations";
import { endMonthsOf, RecurringScreen } from "./RecurringScreen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const ALUGUEL: RecurringItem = {
  seriesId: "s1",
  kind: "expense",
  amountCents: 210_000,
  categoryName: "Moradia",
  description: "Aluguel",
  dayOfMonth: 10,
  startMonth: "2026-01",
  endMonth: null,
};

function setup(items: RecurringItem[] = [ALUGUEL]) {
  const endAction = vi.fn(async () => ({
    ok: true as const,
    value: { seriesId: "s1", deleted: false },
  }));
  render(
    <RecurringScreen
      organizerId="org"
      organizerName="Casa"
      currentMonth="2026-05"
      items={items}
      endAction={endAction}
    />,
  );
  return endAction;
}

describe("RecurringScreen (T11, F5, BR15.5)", () => {
  it("has its title, the way back to the Perfil and nothing in apricot (intent 261214, FR6.1, FR6.2)", () => {
    setup();
    expectScreenTitle("Recorrentes");
    expect(screen.getByTestId("back-link")).toHaveAttribute("href", "/perfil");
    expect(document.querySelector(".bg-accent")).toBeNull();
    expect(screen.queryByTestId("empty-state")).not.toBeInTheDocument();
  });

  it("lists each series with its amount, day and start month", () => {
    setup();
    const row = screen.getByTestId("recurring-row-Aluguel");
    expect(row).toHaveTextContent("Aluguel · Casa");
    expect(row).toHaveTextContent("todo dia 10, desde jan/2026");
    expect(row).toHaveTextContent("R$ 2.100,00");
  });

  it("ends from the chosen month after the confirmation (AC2.10.3)", async () => {
    const endAction = setup();
    await userEvent.click(screen.getByTestId("recurring-end-Aluguel"));
    expect(screen.getByTestId("end-month")).toHaveValue("2026-06");
    await userEvent.selectOptions(screen.getByTestId("end-month"), "2026-07");
    await userEvent.click(screen.getByTestId("end-dialog-confirm"));
    await waitFor(() =>
      expect(endAction).toHaveBeenCalledWith({
        organizerId: "org",
        seriesId: "s1",
        fromMonth: "2026-07",
      }),
    );
    expect(await screen.findByTestId("toast")).toHaveTextContent("Recorrente encerrado.");
    expect(screen.getByTestId("recurring-row-Aluguel")).toHaveTextContent("até jun/2026");
  });

  it("shows the empty state, and offers months from the start up to 12 months ahead", () => {
    setup([]);
    expect(screen.getByTestId("recurring-empty")).toHaveTextContent("Repetir todo mês");
    // Intent 261214, U4 (FR7.1): the kitten asleep and the sentence, with the name of the organizer.
    expectEmptyList("Marque “Repetir todo mês” ao registrar um gasto em Casa e ele aparece aqui.");
    const months = endMonthsOf(ALUGUEL, "2026-05");
    expect(months[0]).toBe("2026-01");
    expect(months.at(-1)).toBe("2027-05");
    expect(endMonthsOf({ ...ALUGUEL, endMonth: "2026-03" }, "2026-05")).toEqual([
      "2026-01",
      "2026-02",
    ]);
  });
});
