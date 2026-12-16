import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { todayInSaoPaulo } from "./account";
import { withAdmin } from "./organizers";

// U4 end-to-end helpers: a second organizer written straight into the U1 tables by the migration
// owner (unit-test-instructions, "Dados de teste"), and the steps of the quick record.

/** "YYYY-MM" of today in São Paulo, and of the month before. */
export function currentMonth(): string {
  return todayInSaoPaulo().slice(0, 7);
}

export function previousMonth(): string {
  const [year, month] = currentMonth().split("-").map(Number) as [number, number];
  const index = year * 12 + month - 2;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** A shared organizer "Casa" of the person with that email, with two expense categories. */
export async function secondOrganizer(email: string, name = "Casa"): Promise<string> {
  return withAdmin(async (sql) => {
    const [person] = await sql<{ id: string; display_name: string }[]>`
      select p.person_id as id, p.display_name from app.user_profile p where p.email = ${email}`;
    if (!person) throw new Error("the person is not activated yet");
    const organizerId = randomUUID();
    await sql`insert into app.organizer (id, name, kind) values (${organizerId}, ${name}, 'shared')`;
    await sql`insert into app.membership (organizer_id, person_id, display_name, role, status)
              values (${organizerId}, ${person.id}, ${person.display_name}, 'owner', 'active')`;
    await sql`insert into app.category (organizer_id, name, kind, is_default, sort_order)
              values (${organizerId}, 'Moradia', 'expense', true, 0),
                     (${organizerId}, 'Mercado', 'expense', true, 1)`;
    return organizerId;
  });
}

export async function openQuickAdd(page: Page) {
  await page.getByTestId("fab-add").click();
  // Intent 261215 (FR2.1, FR2.3): the sheet opens with the keyboard closed, the focus on itself;
  // a tap on the amount opens the keyboard of digits.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await page.getByTestId("amount-input").click();
  await expect(page.getByTestId("amount-input")).toBeFocused();
}

export async function openMoreOptions(page: Page) {
  await page.getByTestId("more-options").click();
  await expect(page.getByTestId("record-description")).toBeVisible();
}

const SHORT_MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/**
 * Work 261209-usability-quick-wins (FR1.1): the toast of a purchase on a card, naming the invoice
 * ("YYYY-MM") it went to, or where its installments start.
 */
export function cardToast(invoiceMonth: string, installments?: number): string {
  const month = `${SHORT_MONTHS[Number(invoiceMonth.slice(5, 7)) - 1]}/${invoiceMonth.slice(0, 4)}`;
  return installments
    ? `${installments} parcelas a partir da fatura de ${month}.`
    : `Compra lançada na fatura de ${month}.`;
}

export async function recordAndWait(page: Page, toast = "Gasto registrado.") {
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText(toast);
}
