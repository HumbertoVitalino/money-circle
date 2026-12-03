import postgres from "postgres";
import { applyAppServerPassword, loadLocalEnv } from "../scripts/local-env.mjs";

// Before the end-to-end run: the local stack is up, app_server has its local password and the
// rate-limit and invitation counters of earlier local runs are cleared (all local requests share
// one address).
export default async function globalSetup(): Promise<void> {
  loadLocalEnv();
  const adminUrl = process.env.LOCAL_DB_ADMIN_URL;
  if (!adminUrl) throw new Error("LOCAL_DB_ADMIN_URL ausente. Rode `npm run db:start`.");
  await applyAppServerPassword();
  const sql = postgres(adminUrl, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await sql`delete from private.auth_attempt`;
    // U3: the invitation sending counters of earlier local runs (100 a day for the application).
    await sql`delete from private.invite_quota`;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
