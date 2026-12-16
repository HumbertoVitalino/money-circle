import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { todayInSaoPaulo } from "../support/account";
import { currentMonth, secondOrganizer } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions } from "../support/overview";

// US6.1 (AC6.1.1–AC6.1.3, BR19.8–BR19.11): "Exportar meus dados (CSV)" downloads one file with the
// transactions of Pessoal and Casa, no income column, and a description "=SOMA(1)" kept as text.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("baixa o CSV com os dois organizadores, sem renda e sem fórmula (AC6.1.1–AC6.1.3)", async ({
  page,
}) => {
  const account = await confirmedAccount("Rafa");
  await signIn(page, account);
  await secondOrganizer(account.email, "Casa");
  const day = `${currentMonth()}-02`;
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 4_590, category: "Alimentação", occurredOn: day, description: "=SOMA(1)" },
  ]);
  await addTransactions(account.email, "Casa", [
    { amountCents: 210_000, category: "Moradia", occurredOn: day, description: "Aluguel; casa" },
  ]);

  await page.goto("/perfil");
  const item = page.getByTestId("profile-item-export");
  await expect(item).toHaveText("Exportar meus dados (CSV)");
  const [download] = await Promise.all([page.waitForEvent("download"), item.click()]);
  expect(download.suggestedFilename()).toBe(`orcabeto-lancamentos-${todayInSaoPaulo()}.csv`);
  const bytes = await readFile(await download.path());
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const lines = bytes.toString("utf8").replace(/^﻿/, "").split("\r\n");
  const date = `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
  expect(lines).toEqual([
    "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou",
    `${date};Casa;Saída;Moradia;-2100,00;"Aluguel; casa";Rafa`,
    `${date};Pessoal;Saída;Alimentação;-45,90;'=SOMA(1);Rafa`,
    "",
  ]);
  expect(lines[0]!.toLowerCase()).not.toMatch(/renda|propor|cota/);
  // Intent 261206 U4 (NFR2.26, BR7.5, AC7.1.3): no wealth, balance, savings or benefit column either.
  expect(lines[0]!.toLowerCase()).not.toMatch(/patrim|saldo|caixinha|benef/);
  await expect(page.getByTestId("export-error")).toBeHidden();
});
