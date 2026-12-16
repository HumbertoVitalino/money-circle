// node --test scripts/apply-auth-config.test.mjs — with a simulated Management API.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAuthPatch, groupState, loadTemplates, main } from "./apply-auth-config.mjs";
import { expectedRedirects } from "./check-auth-config.mjs";

const ORIGIN = "https://orcabeto-homologacao.example";
const SECRET = "segredo-que-nunca-aparece";
const TOKEN = "token-que-nunca-aparece";
const TEMPLATES = { confirmation: "<p>confirmar</p>", recovery: "<p>recuperar</p>" };
const BASE_ENV = { SUPABASE_ACCESS_TOKEN: TOKEN, SUPABASE_PROJECT_REF: "abc", APP_ORIGIN: ORIGIN };
const SMTP_ENV = {
  AUTH_SMTP_HOST: "smtp.example",
  AUTH_SMTP_PORT: "587",
  AUTH_SMTP_USER: "user",
  AUTH_SMTP_PASSWORD: SECRET,
  AUTH_SMTP_SENDER_EMAIL: "nao-responda@orcabeto.example",
};
const GOOGLE_ENV = {
  GOOGLE_CLIENT_ID: "123.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: SECRET,
};

/** A fake Management API that keeps the configuration and applies each PATCH to it. */
function fakeApi(initial = {}, { failPatch, staleReads = 0 } = {}) {
  const state = { ...initial };
  const calls = [];
  // After a PATCH, the next `staleReads` reads still return the configuration from before it.
  let stale = null;
  let staleLeft = 0;
  const impl = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? "GET", headers: init.headers });
    if (init.method === "PATCH") {
      if (failPatch) {
        return { ok: false, status: 400, json: async () => ({ message: failPatch }) };
      }
      stale = { ...state };
      staleLeft = staleReads;
      Object.assign(state, JSON.parse(init.body));
      return { ok: true, status: 200, json: async () => ({ ...state }) };
    }
    if (staleLeft > 0) {
      staleLeft -= 1;
      return { ok: true, status: 200, json: async () => ({ ...stale }) };
    }
    return { ok: true, status: 200, json: async () => ({ ...state }) };
  };
  return { impl, calls, state };
}

function collect() {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
}

describe("apply-auth-config", () => {
  it("builds the session, password, redirect and template fields from APP_ORIGIN", () => {
    const patch = buildAuthPatch({
      env: { ...BASE_ENV, APP_ORIGIN: `${ORIGIN}/` },
      templates: TEMPLATES,
      hasSmtp: false,
    });
    assert.equal(patch.site_url, ORIGIN);
    assert.equal(patch.uri_allow_list, expectedRedirects(ORIGIN).join(","));
    assert.equal(patch.jwt_exp, 900);
    assert.equal(patch.security_refresh_token_reuse_interval, 10);
    assert.equal(patch.mailer_otp_exp, 3600);
    assert.equal(patch.mailer_autoconfirm, false);
    assert.equal(patch.password_min_length, 8);
    // Without SMTP, the free plan refuses a change to the email limit and to the templates
    // (HTTP 400): both are left out.
    assert.equal("rate_limit_email_sent" in patch, false);
    assert.equal("mailer_templates_confirmation_content" in patch, false);
    assert.equal("mailer_templates_recovery_content" in patch, false);
    assert.equal("mailer_subjects_recovery" in patch, false);
    assert.equal("smtp_host" in patch, false);
    assert.equal("external_google_enabled" in patch, false);
  });

  it("adds SMTP, the email limit and Google only when their whole group is set", () => {
    const patch = buildAuthPatch({
      env: { ...BASE_ENV, ...SMTP_ENV, ...GOOGLE_ENV },
      templates: TEMPLATES,
      hasSmtp: true,
    });
    assert.equal(patch.smtp_host, "smtp.example");
    assert.equal(patch.smtp_port, "587");
    assert.equal(patch.smtp_sender_name, "Orçabeto");
    assert.equal(patch.rate_limit_email_sent, 30);
    assert.equal(patch.mailer_templates_confirmation_content, TEMPLATES.confirmation);
    assert.equal(patch.mailer_templates_recovery_content, TEMPLATES.recovery);
    assert.equal(patch.mailer_subjects_recovery, "Crie uma nova senha no Orçabeto");
    assert.equal(patch.external_google_enabled, true);
    assert.equal(
      groupState({ AUTH_SMTP_HOST: "x" }, ["AUTH_SMTP_HOST", "AUTH_SMTP_PORT"]),
      "partial",
    );
    assert.equal(groupState({}, ["AUTH_SMTP_HOST"]), "none");
  });

  it("applies everything and reports only SMTP and Google as pending, without printing secrets", async () => {
    const api = fakeApi();
    const out = collect();
    const code = await main({
      env: BASE_ENV,
      fetchImpl: api.impl,
      log: out.log,
      templates: TEMPLATES,
    });
    assert.equal(code, 0);
    assert.deepEqual(
      api.calls.map((c) => c.method),
      ["GET", "PATCH", "GET"],
    );
    assert.equal(api.state.site_url, ORIGIN);
    const text = out.lines.join("\n");
    assert.match(text, /Pendente: smtp_host/);
    assert.match(text, /Pendente: modelos de email/);
    assert.equal(api.state.mailer_templates_recovery_content, undefined);
    assert.match(text, /Pendente: external_google_enabled/);
    assert.doesNotMatch(text, new RegExp(`${TOKEN}|${SECRET}`));
  });

  it("ends with ok when SMTP and Google are given", async () => {
    const api = fakeApi();
    const out = collect();
    const env = { ...BASE_ENV, ...SMTP_ENV, ...GOOGLE_ENV };
    const code = await main({ env, fetchImpl: api.impl, log: out.log, templates: TEMPLATES });
    assert.equal(code, 0);
    assert.equal(out.lines.at(-1), "Conferência: ok");
    assert.equal(api.state.rate_limit_email_sent, 30);
    assert.doesNotMatch(out.lines.join("\n"), new RegExp(SECRET));
  });

  it("keeps the email limit and the templates when the project already has SMTP", async () => {
    const api = fakeApi({ smtp_host: "smtp.example" });
    await main({ env: BASE_ENV, fetchImpl: api.impl, log: () => {}, templates: TEMPLATES });
    assert.equal(api.state.rate_limit_email_sent, 30);
    assert.equal(api.state.mailer_templates_confirmation_content, TEMPLATES.confirmation);
  });

  it("refuses a missing variable, an origin with a path and a half-set group, calling nothing", async () => {
    for (const env of [
      { ...BASE_ENV, SUPABASE_ACCESS_TOKEN: "" },
      { ...BASE_ENV, APP_ORIGIN: `${ORIGIN}/entrar` },
      { ...BASE_ENV, APP_ORIGIN: "http://orcabeto.example" },
      { ...BASE_ENV, GOOGLE_CLIENT_ID: "only-the-id" },
    ]) {
      const api = fakeApi();
      const code = await main({ env, fetchImpl: api.impl, log: () => {}, templates: TEMPLATES });
      assert.equal(code, 1);
      assert.equal(api.calls.length, 0);
    }
  });

  it("shows the API's error message and status, never the token", async () => {
    const api = fakeApi({}, { failPatch: "Invalid password_required_characters" });
    await assert.rejects(
      main({ env: BASE_ENV, fetchImpl: api.impl, log: () => {}, templates: TEMPLATES }),
      (error) =>
        /HTTP 400: Invalid password_required_characters/.test(error.message) &&
        !error.message.includes(TOKEN),
    );
  });

  it("reads both email templates from supabase/templates", async () => {
    const templates = await loadTemplates();
    assert.match(templates.confirmation, /TokenHash/);
    assert.match(templates.recovery, /TokenHash/);
  });

  it("waits for the saved configuration to be read back before checking", async () => {
    const api = fakeApi({}, { staleReads: 2 });
    const out = collect();
    const waits = [];
    const env = { ...BASE_ENV, ...SMTP_ENV, ...GOOGLE_ENV };
    const code = await main({
      env,
      fetchImpl: api.impl,
      log: out.log,
      templates: TEMPLATES,
      sleep: async (ms) => waits.push(ms),
    });
    assert.equal(code, 0);
    assert.equal(out.lines.at(-1), "Conferência: ok");
    assert.equal(waits.length, 2);
  });

  it("gives up waiting after the last attempt and reports what still diverges", async () => {
    const api = fakeApi({}, { staleReads: 99 });
    const out = collect();
    const code = await main({
      env: { ...BASE_ENV, ...GOOGLE_ENV },
      fetchImpl: api.impl,
      log: out.log,
      templates: TEMPLATES,
      attempts: 3,
      sleep: async () => {},
    });
    assert.equal(code, 1);
    assert.equal(api.calls.filter((c) => c.method === "GET").length, 4);
    assert.match(out.lines.join("\n"), /Diverge sem motivo conhecido: .*site_url/);
  });
});
