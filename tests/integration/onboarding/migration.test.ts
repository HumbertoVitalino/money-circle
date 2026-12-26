import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, type Sql } from "../support/db";
import { deferWelcomeAs } from "../support/balance";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261220 (FR5.5, NFR2): the migration only adds. The database goes back to the previous
// delivery, profiles are written as it writes them, and only then the migration is applied: the
// profiles that existed keep what they had and get both new columns empty. This file resets the
// local database once and leaves it with every migration applied.
const PREVIOUS = "20261213120000";

async function waitForAuth(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "" },
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) return;
    } catch {
      // Restarting: try again.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("Supabase Auth did not come back after the reset");
}

let admin: Sql;
let ana: NamedPerson;
let beto: NamedPerson;
let deferredAt: string;

beforeAll(async () => {
  execSync(`npx supabase db reset --no-seed --version ${PREVIOUS}`, { stdio: "pipe" });
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    const appServer = appServerSql();
    ana = await arrangeNamedPerson(appServer, admin, "ana", "Ana");
    beto = await arrangeNamedPerson(appServer, admin, "beto", "Beto");
    deferredAt = await deferWelcomeAs(appServer, beto.id);
  } finally {
    execSync("npx supabase migration up --local", { stdio: "pipe" });
    await applyAppServerPassword();
  }
}, 600_000);

describe("over the profiles of the previous delivery (FR5.5)", () => {
  it("keeps every profile, with both new columns empty", async () => {
    const rows = await admin<
      { person: string; name: string; left: string | null; mode: unknown; dismissed: unknown }[]
    >`
      select person_id as person, display_name as name, welcome_deferred_at::text as "left",
             usage_mode as mode, first_steps_dismissed_at as dismissed
      from app.user_profile where person_id in (${ana.id}, ${beto.id}) order by display_name`;
    expect(rows).toEqual([
      { person: ana.id, name: "Ana", left: null, mode: null, dismissed: null },
      { person: beto.id, name: "Beto", left: deferredAt, mode: null, dismissed: null },
    ]);
  });
});
