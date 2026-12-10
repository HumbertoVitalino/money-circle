import { expect, test } from "@playwright/test";
import { setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn, withAdmin } from "../support/organizers";

// Intent 261206, U6 (NFR1.61): with simulated 4G and 20 boxes, R13 is usable (the top and the
// list shown, [+ Nova caixinha] ready) in up to 3 s, median of 3 loads, as the switch of U3.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("Investimentos utilizável em até 3 s com 4G simulado e 20 caixinhas (NFR1.61)", async ({
  page,
}) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await setStartingWealth(account.email, 1_000_000, currentMonth());
  await withAdmin(async (sql) => {
    await sql`
      insert into app.savings_box (person_id, name, current_value_cents)
      select p.person_id, 'Caixinha ' || lpad(g::text, 2, '0'), g * 10000
      from app.user_profile p cross join generate_series(1, 20) as g
      where p.email = ${account.email}`;
  });

  // Lighthouse's mobile 4G: 150 ms round trip, 1.6 Mbps down, 750 kbps up (as in U3 and U5).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  const durations: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const started = Date.now();
    await page.goto("/investimentos", { waitUntil: "commit" });
    await expect(page.getByTestId("savings-total-wealth")).toBeVisible();
    await expect(page.getByTestId("savings-list").getByRole("listitem")).toHaveCount(20);
    await expect(page.getByTestId("savings-new")).toBeEnabled();
    durations.push(Date.now() - started);
  }
  durations.sort((a, b) => a - b);
  test.info().annotations.push({ type: "savings-ms", description: durations.join(", ") });
  expect(durations[1]).toBeLessThanOrEqual(3_000);
});
