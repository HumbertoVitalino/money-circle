import { expect, test } from "@playwright/test";
import { currentMonth, previousMonth } from "../support/ledger";
import {
  informIncome,
  memberRow,
  monthName,
  openSplit,
  setIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// US5.1, US5.2 (F1, F4, BR20.3–BR20.6, BR20.10, BR20.12): informing the income of the month with
// who sees it, the warning of 2 members, the suggestion of the month before and the band of who
// has not reported yet.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("informa a renda com só a proporção, e o outro membro vê 'informada' (AC5.1.1–AC5.1.4)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  // AC5.1.1: in an organizer of 1 member (Pessoal) the tab does not appear.
  await expect(page.getByTestId("tab-transactions")).toBeVisible();
  await expect(page.getByTestId("tab-split")).toHaveCount(0);

  await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  await page.reload();
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await page.getByTestId("tab-split").click();
  await expect(page).toHaveURL(/\/divisao$/);
  await expect(page.getByTestId("income-card-amount")).toHaveText("não informada");
  await expect(page.getByTestId("income-open")).toHaveText("Informar");

  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("income-dialog")).toBeVisible();
  // AC5.1.3: exactly 2 members, the other can work out the income from the proportion.
  await expect(page.getByTestId("income-deduction")).toBeVisible();
  await expect(page.getByTestId("income-visibility-proportion")).toBeChecked();
  // AC5.1.4: Salvar stays disabled with R$ 0,00.
  await expect(page.getByTestId("income-save")).toBeDisabled();
  await page.getByTestId("amount-input").fill("0,00");
  await expect(page.getByTestId("income-save")).toBeDisabled();
  await expect(page.getByTestId("income-hint")).toHaveText("Informe uma renda maior que zero");

  // BR20.6: without the consent it does not save.
  await page.getByTestId("amount-input").fill("4000");
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("income-error")).toHaveText("Marque a concordância para salvar");
  await page.getByTestId("income-consent").check();
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Renda salva.");
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 4.000,00");
  await expect(page.getByTestId("income-card-visibility")).toHaveText("Visível: só a proporção");

  // AC5.1.2: Rafa informs his own and sees Ana's proportion and "informada", never the value.
  await openSplit(rafa!.page);
  await expect(memberRow(rafa!.page, "Ana").getByTestId("split-member-income")).toHaveText(
    "Renda: informada",
  );
  await informIncome(rafa!.page, "6000");
  await expect(rafa!.page.getByTestId("split-panel")).toHaveAttribute("data-status", "no-split");
  const anaRow = memberRow(rafa!.page, "Ana");
  await expect(anaRow.getByTestId("split-member-income")).toHaveText("Renda: informada");
  await expect(anaRow.getByTestId("split-member-proportion")).toHaveText("40,0%");
  await expect(rafa!.page.getByTestId("split")).not.toContainText("4.000,00");
  expect(await rafa!.page.content()).not.toContain("400000");
  await rafa!.close();
});

test("sugere a renda do mês anterior e avisa quem ainda não informou (AC5.2.1, AC5.2.2)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  await setIncome(casa, ana!.account.email, previousMonth(), 600_000);
  const month = monthName(currentMonth());

  // AC5.2.2: inside Casa, the band says who has not reported the current month.
  await page.reload();
  await expect(page.getByTestId("pending-income")).toHaveText(
    new RegExp(`(Ana e Rafa|Rafa e Ana) ainda não informaram a renda de ${month}`),
  );

  // AC5.2.1: the field comes with the income of the month before, to confirm or change.
  await openSplit(page);
  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("amount-input")).toHaveValue("6.000,00");
  await expect(page.getByTestId("income-hint")).toContainText("Sugestão");
  await expect(page.getByTestId("income-consent")).toHaveCount(0);
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Renda salva.");
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 6.000,00");

  // Rafa opens Casa: only he is missing now; once he reports, the band goes away.
  await rafa!.page.reload();
  await expect(rafa!.page.getByTestId("pending-income")).toContainText(
    `Rafa ainda não informou a renda de ${month}`,
  );
  await page.goto("/inicio");
  await expect(page.getByTestId("pending-income")).toContainText(
    `Rafa ainda não informou a renda de ${month}`,
  );
  await openSplit(rafa!.page);
  await informIncome(rafa!.page, "4000");
  await rafa!.page.goto("/inicio");
  await expect(rafa!.page.getByTestId("month-title")).toBeVisible();
  await expect(rafa!.page.getByTestId("pending-income")).toHaveCount(0);
  await rafa!.close();
});
