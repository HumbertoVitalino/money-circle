import { defineConfig } from "drizzle-kit";

// `npm run db:generate` writes table migrations into supabase/migrations/ with the timestamp
// prefix the Supabase CLI accepts. The CLI applies them (locally, in homologação and produção).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/platform/db/schema.ts",
  out: "./supabase/migrations",
  schemaFilter: ["app"],
  migrations: {
    prefix: "supabase",
  },
  strict: true,
  verbose: true,
});
