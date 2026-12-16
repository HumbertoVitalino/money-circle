import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "./animations";
import { expect, type Locator, type Page } from "@playwright/test";
import { currentMonth } from "./ledger";
import { monthName, type SharedOrganizer } from "./income-split";
import { withAdmin } from "./organizers";

// Intent 261206, U2 end-to-end helpers: the section "Entradas do mês" of Perfil > Rendimentos,
// R4 (MonthIncomeDialog) and R5 (OneOffIncomeForm); a frozen month written straight into the
// table by the migration owner (unit-test-instructions, "Dados de teste"); and the axe check.

/** "YYYY-MM" `count` months before the current one in São Paulo. */
export function monthsAgo(count: number): string {
  const [year, month] = currentMonth().split("-").map(Number) as [number, number];
  const index = year * 12 + month - 1 - count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** As R4 writes the month: "dezembro", or "dezembro de 2025" outside the current year. */
export function monthWord(month: string): string {
  const name = monthName(month);
  return month.slice(0, 4) === currentMonth().slice(0, 4)
    ? name
    : `${name} de ${month.slice(0, 4)}`;
}

/** Opens Perfil > Rendimentos in `month` (the current one without `?mes`). */
export async function openEntries(page: Page, month?: string) {
  await page.goto(month ? `/perfil/rendimentos?mes=${month}` : "/perfil/rendimentos");
  await expect(page.getByTestId("month-income-section")).toBeVisible();
}

/** [Abrir] of the section, then R4 of `month`. */
export async function openMonthDialog(page: Page, month: string): Promise<Locator> {
  await page.getByTestId("month-income-open").click();
  const dialog = page.getByRole("dialog", { name: `Entradas de ${monthWord(month)}` });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The field "<source> neste mês" of R4. */
export function monthField(page: Page, source: string): Locator {
  return page.getByRole("textbox", { name: `${source} neste mês` });
}

/** Marks `month` of the organizer as frozen, as a member's exit would (BR3.3). */
export async function freezeMonth(
  organizer: SharedOrganizer,
  email: string,
  month: string,
): Promise<void> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  await withAdmin(
    (sql) => sql`insert into app.split_snapshot (organizer_id, month, split_total_cents,
                                                  reason_membership_id, reason)
                 values (${organizer.organizerId}, ${month}, 0, ${membershipId}, 'left')`,
  );
}

export async function expectNoViolations(page: Page, name: string) {
  await expect(page, name).toHaveTitle(/\S/);
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, name).toEqual([]);
}
