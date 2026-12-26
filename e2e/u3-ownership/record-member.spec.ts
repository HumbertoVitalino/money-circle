import { expect, test } from "@playwright/test";
import { openMoreOptions, openQuickAdd, recordAndWait } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (US2.1; AC2.1.x; BR1.1, BR1.4, BR2.1, BR7.3, BR9.1): Ana records an expense
// "Só de Beto" in the quick record of Casa; the sentence says Beto must confirm it; each of them
// sees the mark from their own point of view in the month list.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("registra um gasto Só de Beto e cada um vê a marca do seu lado (AC2.1.1, AC2.1.2, AC2.1.3)", async ({
  page,
  browser,
}) => {
  const { beto, betoMembershipId } = await ownershipCasa(page, browser);

  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("120,00");
  await page.getByTestId("category-chip-Mercado").click();
  await openMoreOptions(page);
  // "Dividida" comes checked; the options are said from Ana's point of view.
  await expect(page.getByTestId("ownership-split")).toBeChecked();
  await expect(page.getByTestId("ownership-author")).toHaveAccessibleName("Só minha");
  const onlyBeto = page.getByTestId(`ownership-member-${betoMembershipId}`);
  await expect(onlyBeto).toHaveAccessibleName("Só de Beto");
  await onlyBeto.check();
  await expect(page.getByTestId("ownership-sentence")).toHaveText(
    "Beto precisa confirmar este gasto. Até lá ele não desconta de ninguém.",
  );
  await expectNoViolations(page, "Registro com Só de Beto (T4)");
  await page.getByTestId("record-description").fill("Tênis do Beto");
  await recordAndWait(page);

  // Ana sees who must confirm; Beto sees that it waits for him.
  await expect(rowOf(page, "Tênis do Beto")).toContainText("aguardando confirmação de Beto");
  await beto.page.reload();
  await expect(rowOf(beto.page, "Tênis do Beto")).toContainText("aguardando sua confirmação");
  await expectNoViolations(beto.page, "Lista com o gasto esperando a confirmação (T2)");
  await beto.close();
});
