import { expect, test } from "@playwright/test";
import {
  acceptInNewContext,
  confirmedAccount,
  createOrganizer,
  invite,
  openMembers,
  recordExpense,
  resetAuthAttempts,
  signIn,
  withAdmin,
} from "../support/organizers";

// U3 end to end (F6–F8, F10, BR11.2–BR11.6, BR12.1): the author in the list, leaving, removing
// and deleting the organizer.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("autor nos lançamentos, sair, remover e apagar o organizador", async ({ page, browser }) => {
  const ana = await confirmedAccount("Ana");
  const beto = await confirmedAccount("Beto");
  const caio = await confirmedAccount("Caio");
  await signIn(page, ana);
  await createOrganizer(page, "Casa");
  await openMembers(page);
  await invite(page, beto.email);
  await invite(page, caio.email);

  // Beto joins and records an expense: Ana sees him as the author (BR11.6).
  const asBeto = await acceptInNewContext(browser, beto, "Casa");
  await recordExpense(asBeto.page, "42,00");
  await page.getByTestId("tab-transactions").click();
  await expect(page.getByTestId("transaction-row").first()).toContainText("Beto");

  // Beto leaves: his transactions stay, as "ex-membro" (BR11.2, BR11.3). Intent 261220 (FR6.4):
  // the sentence says "organizador" instead of "espaço".
  await openMembers(asBeto.page);
  await expect(asBeto.page.getByTestId("members-sentence")).toHaveText(
    "Você e Ana estão neste organizador.",
  );
  await asBeto.page.getByTestId("leave-organizer").click();
  await expect(asBeto.page.getByRole("alertdialog")).toContainText(
    "Você deixa de ver Casa. Os lançamentos que você fez continuam lá, como ex-membro.",
  );
  await asBeto.page.getByTestId("confirm-dialog-confirm").click();
  await expect(asBeto.page).toHaveURL(/\/inicio$/);
  await expect(asBeto.page.getByTestId("organizer-name")).toHaveText("Pessoal");
  await page.reload();
  await expect(page.getByTestId("transaction-row").first()).toContainText("ex-membro");

  // Caio joins; Ana removes him (BR11.4).
  const asCaio = await acceptInNewContext(browser, caio, "Casa");
  await openMembers(page);
  await expect(page.getByTestId("member-row-Caio")).toBeVisible();
  await page.getByTestId("member-remove-Caio").click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "Caio deixa de ver Casa. Os lançamentos dela continuam, como ex-membro.",
  );
  await page.getByTestId("confirm-dialog-confirm").click();
  await expect(page.getByTestId("member-row-Caio")).toHaveCount(0);
  await asCaio.page.reload();
  await expect(asCaio.page.getByTestId("organizer-name")).toHaveText("Pessoal");

  // Ana deletes Casa after seeing what goes (BR12.1).
  await page.getByTestId("delete-organizer").click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "Isso apaga 1 lançamento e tira o acesso de 0 membros.",
  );
  await page.getByTestId("confirm-dialog-cancel").click();
  // Until U4 the transactions are deleted by the migration owner, in the role of the Ledger.
  await withAdmin(
    (sql) => sql`delete from app.transaction where organizer_id in (
                   select id from app.organizer where name = 'Casa' and kind = 'shared'
                   and id in (select organizer_id from app.membership m
                              join app.user_profile p on p.person_id = m.person_id
                              where p.email = ${ana.email}))`,
  );
  await page.reload();
  await page.getByTestId("delete-organizer").click();
  await expect(page.getByRole("alertdialog", { name: "Apagar Casa?" })).toContainText(
    "Isso apaga 0 lançamentos e tira o acesso de 0 membros.",
  );
  await page.getByTestId("confirm-dialog-confirm").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");
  await page.getByTestId("organizer-switcher").click();
  await expect(page.getByRole("option")).toHaveText([/^Pessoal/]);

  await asBeto.context.close();
  await asCaio.context.close();
});
