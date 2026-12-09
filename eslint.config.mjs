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
  // Intent 261206, U4 (NFR3.24): money in the balance is integer cents; no floating-point parsing
  // nor rounding to a fixed number of decimals. U5 (NFR3.35): the same in the Cards module.
  {
    files: ["src/personal-balance/**/*.{ts,tsx}", "src/cards/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "parseFloat", message: "Money is integer cents (NFR3.24)." },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Number", property: "parseFloat", message: "Money is integer cents (NFR3.24)." },
        { property: "toFixed", message: "Money is integer cents (NFR3.24)." },
      ],
    },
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
