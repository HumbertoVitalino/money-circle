// Applies the Auth configuration of a hosted environment (docs/operacao/ambientes.md, sections 2
// and 7) through the Supabase Management API, then runs the same check as deliver.yml
// (check-auth-config.mjs). Values come from supabase/config.jsonc and supabase/templates/, so a
// hosted project behaves like the local one.
//
//   SUPABASE_ACCESS_TOKEN=… SUPABASE_PROJECT_REF=… APP_ORIGIN=https://… node scripts/apply-auth-config.mjs
//
// Optional groups, applied only when every variable of the group is set:
//   SMTP of the Auth emails: AUTH_SMTP_HOST, AUTH_SMTP_PORT, AUTH_SMTP_USER, AUTH_SMTP_PASSWORD,
//     AUTH_SMTP_SENDER_EMAIL (and AUTH_SMTP_SENDER_NAME, default "Orçabeto").
//   Google sign-in: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// The token and the secrets are never printed; API responses are never printed either, only the
// HTTP status and the API's own error message.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { divergentFields, expectedRedirects } from "./check-auth-config.mjs";

const TEMPLATES = new URL("../supabase/templates/", import.meta.url);

export const SMTP_VARIABLES = [
  "AUTH_SMTP_HOST",
  "AUTH_SMTP_PORT",
  "AUTH_SMTP_USER",
  "AUTH_SMTP_PASSWORD",
  "AUTH_SMTP_SENDER_EMAIL",
];
export const GOOGLE_VARIABLES = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];

/** Which variables of a group are set: "all", "none" or "partial". */
export function groupState(env, names) {
  const set = names.filter((name) => typeof env[name] === "string" && env[name].trim() !== "");
  if (set.length === names.length) return "all";
  return set.length === 0 ? "none" : "partial";
}

/**
 * The PATCH body. `hasSmtp` says whether the project will have its own SMTP after this call:
 * on the free plan, Supabase only accepts a change to the email rate limit and to the email
 * templates with a custom SMTP, so both are sent only then.
 */
export function buildAuthPatch({ env, templates, hasSmtp }) {
  const origin = env.APP_ORIGIN.replace(/\/+$/, "");
  const patch = {
    site_url: origin,
    uri_allow_list: expectedRedirects(origin).join(","),
    // Sessions (NFR14.15): 900 s access token, rotating refresh tokens, 10 s reuse interval.
    jwt_exp: 900,
    refresh_token_rotation_enabled: true,
    security_refresh_token_reuse_interval: 10,
    // Email sign-up with confirmation; no anonymous sign-in, no manual linking.
    external_email_enabled: true,
    disable_signup: false,
    mailer_autoconfirm: false,
    external_anonymous_users_enabled: false,
    security_manual_linking_enabled: false,
    mailer_secure_email_change_enabled: true,
    mailer_otp_exp: 3600,
    // BR1.2: at least 8 characters, with letters and digits.
    password_min_length: 8,
    password_required_characters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ:0123456789",
    // General ceilings; the per-person limits are the application's (src/platform/rate-limit/).
    rate_limit_otp: 300,
    rate_limit_token_refresh: 150,
  };
  if (groupState(env, SMTP_VARIABLES) === "all") {
    Object.assign(patch, {
      smtp_host: env.AUTH_SMTP_HOST,
      smtp_port: String(env.AUTH_SMTP_PORT),
      smtp_user: env.AUTH_SMTP_USER,
      smtp_pass: env.AUTH_SMTP_PASSWORD,
      smtp_admin_email: env.AUTH_SMTP_SENDER_EMAIL,
      smtp_sender_name: env.AUTH_SMTP_SENDER_NAME || "Orçabeto",
    });
  }
  if (hasSmtp) {
    Object.assign(patch, {
      // NFR14.16: 30 emails per hour, confirmation and recovery together.
      rate_limit_email_sent: 30,
      mailer_subjects_confirmation: "Confirme seu email no Orçabeto",
      mailer_templates_confirmation_content: templates.confirmation,
      mailer_subjects_recovery: "Crie uma nova senha no Orçabeto",
      mailer_templates_recovery_content: templates.recovery,
    });
  }
  if (groupState(env, GOOGLE_VARIABLES) === "all") {
    Object.assign(patch, {
      external_google_enabled: true,
      external_google_client_id: env.GOOGLE_CLIENT_ID,
      external_google_secret: env.GOOGLE_CLIENT_SECRET,
    });
  }
  return patch;
}

/** What each field still left by the check means, for the person running the script. */
export const PENDING_HINTS = {
  smtp_host: "SMTP ainda não configurado (defina as variáveis AUTH_SMTP_*)",
  rate_limit_email_sent: "limite de emails, aplicado junto com o SMTP (exigência do Supabase)",
  external_google_enabled:
    "Google ainda não ligado (defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET)",
  external_google_client_id: "ID do cliente Google ainda não definido",
};

async function call(fetchImpl, url, token, init = {}) {
  const response = await fetchImpl(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      if (body && typeof body.message === "string") detail = `: ${body.message.slice(0, 300)}`;
    } catch {
      // no JSON body
    }
    throw new Error(`API de gerenciamento respondeu HTTP ${response.status}${detail}`);
  }
  return response.json();
}

export async function loadTemplates(read = (name) => readFile(new URL(name, TEMPLATES), "utf8")) {
  return { confirmation: await read("confirmation.html"), recovery: await read("recovery.html") };
}

export async function main({
  env = process.env,
  fetchImpl = fetch,
  log = console.log,
  templates,
  attempts = 6,
  waitMs = 5_000,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  for (const name of ["SUPABASE_ACCESS_TOKEN", "SUPABASE_PROJECT_REF", "APP_ORIGIN"]) {
    if (!env[name]) {
      log(`Defina ${name}`);
      return 1;
    }
  }
  if (!/^https:\/\/[^/]+\/?$/.test(env.APP_ORIGIN)) {
    log(
      "APP_ORIGIN deve ser só o endereço, com https e sem caminho (ex.: https://orcabeto.example)",
    );
    return 1;
  }
  for (const [label, names] of [
    ["SMTP", SMTP_VARIABLES],
    ["Google", GOOGLE_VARIABLES],
  ]) {
    if (groupState(env, names) === "partial") {
      log(`${label}: defina todas estas variáveis, ou nenhuma: ${names.join(", ")}`);
      return 1;
    }
  }

  const url = `https://api.supabase.com/v1/projects/${encodeURIComponent(env.SUPABASE_PROJECT_REF)}/config/auth`;
  const token = env.SUPABASE_ACCESS_TOKEN;
  const current = await call(fetchImpl, url, token);
  const hasSmtp =
    groupState(env, SMTP_VARIABLES) === "all" ||
    (typeof current?.smtp_host === "string" && current.smtp_host.trim() !== "");

  const patch = buildAuthPatch({ env, templates: templates ?? (await loadTemplates()), hasSmtp });
  await call(fetchImpl, url, token, { method: "PATCH", body: JSON.stringify(patch) });
  log(`Configuração do Auth aplicada (${Object.keys(patch).length} campos).`);
  if (!hasSmtp)
    log("Pendente: modelos de email — aplicados junto com o SMTP (exigência do Supabase)");

  // The saved configuration takes a few seconds to be read back: while a field this call has
  // just set still diverges, wait and read again, up to `attempts` times.
  let divergent = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    divergent = divergentFields(await call(fetchImpl, url, token), env.APP_ORIGIN);
    if (!divergent.some((field) => field in patch) || attempt === attempts) break;
    await sleep(waitMs);
  }
  if (divergent.length === 0) {
    log("Conferência: ok");
    return 0;
  }
  const unexpected = divergent.filter((field) => !(field in PENDING_HINTS));
  for (const field of divergent) {
    log(`Pendente: ${field}${PENDING_HINTS[field] ? ` — ${PENDING_HINTS[field]}` : ""}`);
  }
  if (unexpected.length > 0) {
    log(`Diverge sem motivo conhecido: ${unexpected.join(", ")}`);
    return 1;
  }
  log("Conferência: só faltam SMTP e/ou Google; rode de novo quando tiver os dados.");
  return 0;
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
