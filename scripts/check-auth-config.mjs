// U7 Auth configuration check (cicd-pipeline.md, "Conferência da configuração do Auth").
// Reads GET /v1/projects/<ref>/config/auth of the Supabase Management API and compares only the
// fields of a closed list with what the environment must have. The response is never printed
// nor written; secret fields (SMTP password, Google secret) are never read, not even to compare.
// The output is "ok" or the names of the fields that diverge.
//
//   SUPABASE_ACCESS_TOKEN=… SUPABASE_PROJECT_REF=… APP_ORIGIN=https://… node scripts/check-auth-config.mjs
import { pathToFileURL } from "node:url";

/** The closed list: field, expected value and the matching `config.jsonc` key (documentation). */
export const CHECKED_FIELDS = [
  "jwt_exp",
  "refresh_token_rotation_enabled",
  "security_refresh_token_reuse_interval",
  "mailer_otp_exp",
  "rate_limit_email_sent",
  "external_google_enabled",
  "external_google_client_id",
  "smtp_host",
  "site_url",
  "uri_allow_list",
];

/** The return addresses of the environment, exactly (BR10.6, BR21.6, BR21.10). */
export function expectedRedirects(appOrigin) {
  const origin = appOrigin.replace(/\/+$/, "");
  return [
    `${origin}/auth/confirmar`,
    `${origin}/auth/confirmar/convite/*`,
    `${origin}/auth/google/retorno`,
    `${origin}/auth/recuperar`,
  ];
}

const filled = (value) => typeof value === "string" && value.trim() !== "";

/**
 * The names of the fields that diverge, in the order of CHECKED_FIELDS. Reads `config` only
 * through the closed list.
 */
export function divergentFields(config, appOrigin) {
  const origin = appOrigin.replace(/\/+$/, "");
  const read = (field) => (config && typeof config === "object" ? config[field] : undefined);
  const checks = {
    jwt_exp: () => read("jwt_exp") === 900,
    refresh_token_rotation_enabled: () => read("refresh_token_rotation_enabled") === true,
    security_refresh_token_reuse_interval: () =>
      read("security_refresh_token_reuse_interval") === 10,
    mailer_otp_exp: () => read("mailer_otp_exp") === 3600,
    rate_limit_email_sent: () => read("rate_limit_email_sent") === 30,
    external_google_enabled: () => read("external_google_enabled") === true,
    external_google_client_id: () => filled(read("external_google_client_id")),
    smtp_host: () => filled(read("smtp_host")),
    site_url: () => String(read("site_url") ?? "").replace(/\/+$/, "") === origin,
    uri_allow_list: () => {
      const listed = String(read("uri_allow_list") ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      const expected = expectedRedirects(origin);
      return (
        listed.length === expected.length &&
        new Set(listed).size === listed.length &&
        expected.every((entry) => listed.includes(entry))
      );
    },
  };
  return CHECKED_FIELDS.filter((field) => !checks[field]());
}

/** Fetches the configuration; only the HTTP status goes to an error, never the body. */
export async function fetchAuthConfig({ token, projectRef, fetchImpl = fetch }) {
  const response = await fetchImpl(
    `https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/config/auth`,
    { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
  );
  if (!response.ok) throw new Error(`API de gerenciamento respondeu HTTP ${response.status}`);
  return response.json();
}

export async function main({ env = process.env, fetchImpl = fetch, log = console.log } = {}) {
  for (const name of ["SUPABASE_ACCESS_TOKEN", "SUPABASE_PROJECT_REF", "APP_ORIGIN"]) {
    if (!env[name]) {
      log(`Defina ${name}`);
      return 1;
    }
  }
  const config = await fetchAuthConfig({
    token: env.SUPABASE_ACCESS_TOKEN,
    projectRef: env.SUPABASE_PROJECT_REF,
    fetchImpl,
  });
  const divergent = divergentFields(config, env.APP_ORIGIN);
  if (divergent.length === 0) {
    log("ok");
    return 0;
  }
  log(`Configuração do Auth diverge em: ${divergent.join(", ")}`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.log(error instanceof Error ? error.message : "Falha inesperada");
      process.exitCode = 1;
    });
}
