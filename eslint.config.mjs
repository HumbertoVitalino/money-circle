import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The connection pool may only be reached through the two database paths
// (security-design §3): withPersonTransaction and withServerCall.
const DB_PATH_FILES = ["src/platform/db/person-transaction.ts", "src/platform/db/server-call.ts"];
const restrictedPoolImports = {
  "no-restricted-imports": [
    "error",
    {
      paths: [
        {
          name: "postgres",
          message: "Use withPersonTransaction or withServerCall (src/platform/db).",
        },
      ],
      patterns: [
        {
          group: ["**/platform/db/client", "@/platform/db/client", "./client", "../client"],
          message:
            "The pool is reachable only via withPersonTransaction or withServerCall (security-design §3).",
        },
      ],
    },
  ],
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [...DB_PATH_FILES, "src/platform/db/client.ts", "src/**/*.test.{ts,tsx}"],
    rules: restrictedPoolImports,
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "design-system/**",
    "aidlc/**",
    ".claude/**",
    "supabase/.temp/**",
  ]),
]);

export default eslintConfig;
