import { expect, test } from "@playwright/test";
import { setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn, withAdmin } from "../support/organizers";

// Intent 261206, U7 (NFR1.69): with simulated 4G, a VR with 24 recharges and 40 expenses paid
// with it this month, R14 is usable (the card with the balance and "Onde gastei" shown,
// [Registrar recarga] ready) in up to 3 s, median of 3 loads, as R13 of U6.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("VR/VA utilizável em até 3 s com 4G simulado (NFR1.69)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  const month = currentMonth();
  await setStartingWealth(account.email, 1_000_000, month);
  await withAdmin(async (sql) => {
    const [person] = await sql<{ id: string; organizer: string }[]>`
      select p.person_id as id, o.id as organizer
      from app.user_profile p join app.organizer o on o.personal_owner_id = p.person_id
      where p.email = ${account.email}`;
    if (!person) throw new Error("the person is not activated yet");
    const [benefit] = await sql<{ id: string }[]>`
      insert into app.benefit (person_id, kind, name) values (${person.id}, 'vr', 'VR')
      returning id`;
    await sql`
      insert into app.benefit_recharge (benefit_id, person_id, amount_cents, recharged_on, idempotency_key)
      select ${benefit!.id}, ${person.id}, 80000,
             (date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
               - make_interval(months => g))::date,
             'e2e-recharge-' || g
      from generate_series(0, 23) as g`;
    const [category] = await sql<{ id: string }[]>`
      select id from app.category where organizer_id = ${person.organizer} and kind = 'expense'
      limit 1`;
    const [membership] = await sql<{ id: string }[]>`
      select id from app.membership where organizer_id = ${person.organizer} and person_id = ${person.id}`;
    await sql`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key, paid_with_benefit_id)
      select ${person.organizer}, 'expense', 1500 + g, ${category!.id}, ${`${month}-01`}::date,
             ${membership!.id}, gen_random_uuid(), ${benefit!.id}
      from generate_series(1, 40) as g`;
  });

  // Lighthouse's mobile 4G: 150 ms round trip, 1.6 Mbps down, 750 kbps up (as in U3, U5 and U6).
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
    await page.goto("/vr-va", { waitUntil: "commit" });
    await expect(page.getByTestId("benefit-balance-vr")).toBeVisible();
    await expect(page.getByTestId("benefits-usage-count")).toContainText("40 usos");
    await expect(page.getByTestId("benefit-recharge-vr")).toBeEnabled();
    durations.push(Date.now() - started);
  }
  durations.sort((a, b) => a - b);
  test.info().annotations.push({ type: "benefits-ms", description: durations.join(", ") });
  expect(durations[1]).toBeLessThanOrEqual(3_000);
});
