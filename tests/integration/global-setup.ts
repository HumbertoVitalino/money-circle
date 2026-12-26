import { execSync } from "node:child_process";
import { applyAppServerPassword, loadLocalEnv } from "../../scripts/local-env.mjs";

// Runs once before the integration project:
// 1. checks that the local Supabase (Docker) is up;
// 2. re-applies every migration from scratch (`supabase db reset`);
// 3. sets the app_server password from DATABASE_URL (the migration never holds it, NFR4.4).
export default async function setup(): Promise<void> {
  loadLocalEnv();
  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey || !process.env.LOCAL_DB_ADMIN_URL) {
    throw new Error(
      "Variáveis do Supabase local ausentes. Rode `npm run db:start` (gera o .env.local).",
    );
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    throw new Error(
      `O Supabase local não respondeu (${String(error)}). Ligue o Docker e rode \`npm run db:start\`.`,
    );
  }

  execSync("npx supabase db reset --no-seed", { stdio: "inherit" });
  await applyAppServerPassword();
}
