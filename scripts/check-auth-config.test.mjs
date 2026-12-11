// node --test scripts/check-auth-config.test.mjs — with a simulated Management API response.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHECKED_FIELDS,
  divergentFields,
  expectedRedirects,
  exposesAppSchema,
  main,
} from "./check-auth-config.mjs";

const ORIGIN = "https://orcabeto.example";
const SECRET = "segredo-que-nunca-aparece";

function goodConfig() {
  return {
    jwt_exp: 900,
    refresh_token_rotation_enabled: true,
    security_refresh_token_reuse_interval: 10,
    mailer_otp_exp: 3600,
    rate_limit_email_sent: 30,
    external_google_enabled: true,
    external_google_client_id: "123.apps.googleusercontent.com",
    external_google_secret: SECRET,
    smtp_host: "smtp.example",
    smtp_pass: SECRET,
    site_url: ORIGIN,
    uri_allow_list: expectedRedirects(ORIGIN).join(","),
  };
}

/** The Data API configuration of a hosted project, without the `app` schema. */
const DATA_API = { db_schema: "public,graphql_public", max_rows: 1000 };

/** Answers the Auth configuration with `body` and the Data API one with `dataApi`. */
function fakeFetch(body, status = 200, dataApi = DATA_API) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const answer = url.endsWith("/postgrest") ? dataApi : body;
    return { ok: status >= 200 && status < 300, status, json: async () => answer };
  };
  return { impl, calls };
}

describe("exposesAppSchema (intent 261206, NFR2.4)", () => {
  it("accepts the schemas a hosted project serves by default", () => {
    assert.equal(exposesAppSchema(DATA_API), false);
    assert.equal(exposesAppSchema({ db_schema: "public, storage, graphql_public" }), false);
    assert.equal(exposesAppSchema({ db_schema: "application" }), false);
  });

  it("refuses a list that names app, with spaces, quotes or another case", () => {
    for (const db_schema of ["public,app", " app ,public", 'public,"app"', "APP"]) {
      assert.equal(exposesAppSchema({ db_schema }), true);
    }
  });

  it("treats a missing answer as not exposing anything", () => {
    assert.equal(exposesAppSchema(null), false);
    assert.equal(exposesAppSchema({}), false);
  });
});

describe("divergentFields", () => {
  it("accepts the expected configuration", () => {
    assert.deepEqual(divergentFields(goodConfig(), ORIGIN), []);
  });

  it("names each divergent field, in the closed list's order", () => {
    const config = {
      ...goodConfig(),
      jwt_exp: 3600,
      external_google_enabled: false,
      external_google_client_id: " ",
      smtp_host: "",
    };
    assert.deepEqual(divergentFields(config, ORIGIN), [
      "jwt_exp",
      "external_google_enabled",
      "external_google_client_id",
      "smtp_host",
    ]);
  });

  it("requires exactly the environment's return addresses", () => {
    const extra = {
      ...goodConfig(),
      uri_allow_list: `${goodConfig().uri_allow_list},https://evil.example/*`,
    };
    const missing = {
      ...goodConfig(),
      uri_allow_list: expectedRedirects(ORIGIN).slice(1).join(","),
    };
    const otherOrigin = {
      ...goodConfig(),
      uri_allow_list: expectedRedirects("https://outro.example").join(","),
    };
    for (const config of [extra, missing, otherOrigin]) {
      assert.deepEqual(divergentFields(config, ORIGIN), ["uri_allow_list"]);
    }
  });

  it("compares site_url with the environment's origin, ignoring a trailing slash", () => {
    assert.deepEqual(divergentFields({ ...goodConfig(), site_url: `${ORIGIN}/` }, ORIGIN), []);
    assert.deepEqual(
      divergentFields({ ...goodConfig(), site_url: "http://localhost:3000" }, ORIGIN),
      ["site_url"],
    );
  });

  it("treats a missing response as every field divergent", () => {
    assert.deepEqual(divergentFields(null, ORIGIN), CHECKED_FIELDS);
  });

  it("never reads a secret field", () => {
    const read = [];
    const config = new Proxy(goodConfig(), {
      get(target, field) {
        read.push(field);
        return target[field];
      },
    });
    divergentFields(config, ORIGIN);
    assert.ok(!read.includes("smtp_pass"));
    assert.ok(!read.includes("external_google_secret"));
    assert.ok(read.every((field) => CHECKED_FIELDS.includes(field)));
  });
});

describe("main", () => {
  const env = {
    SUPABASE_ACCESS_TOKEN: "token",
    SUPABASE_PROJECT_REF: "abcdefgh",
    APP_ORIGIN: ORIGIN,
  };

  it("prints only ok for a matching configuration", async () => {
    const lines = [];
    const { impl, calls } = fakeFetch(goodConfig());
    assert.equal(await main({ env, fetchImpl: impl, log: (line) => lines.push(line) }), 0);
    assert.deepEqual(lines, ["ok"]);
    assert.equal(calls[0].url, "https://api.supabase.com/v1/projects/abcdefgh/config/auth");
    assert.equal(calls[0].init.headers.Authorization, "Bearer token");
    assert.equal(calls[1].url, "https://api.supabase.com/v1/projects/abcdefgh/postgrest");
    assert.equal(calls[1].init.headers.Authorization, "Bearer token");
  });

  it("fails when the Data API exposes the app schema, saying only that (NFR2.4)", async () => {
    const lines = [];
    const { impl } = fakeFetch(goodConfig(), 200, { db_schema: "public,app", jwt_secret: SECRET });
    assert.equal(await main({ env, fetchImpl: impl, log: (line) => lines.push(line) }), 1);
    assert.deepEqual(lines, ["A API de dados expõe o esquema app"]);
  });

  it("names both problems when the Auth diverges and the app schema is exposed", async () => {
    const lines = [];
    const { impl } = fakeFetch({ ...goodConfig(), jwt_exp: 3600 }, 200, { db_schema: "app" });
    assert.equal(await main({ env, fetchImpl: impl, log: (line) => lines.push(line) }), 1);
    assert.deepEqual(lines, [
      "Configuração do Auth diverge em: jwt_exp",
      "A API de dados expõe o esquema app",
    ]);
  });

  it("prints only the divergent field names, never a value", async () => {
    const lines = [];
    const { impl } = fakeFetch({ ...goodConfig(), mailer_otp_exp: 86400 });
    assert.equal(await main({ env, fetchImpl: impl, log: (line) => lines.push(line) }), 1);
    assert.deepEqual(lines, ["Configuração do Auth diverge em: mailer_otp_exp"]);
    const printed = lines.join("\n");
    for (const value of [SECRET, "86400", "smtp.example", "apps.googleusercontent.com", "token"]) {
      assert.ok(!printed.includes(value));
    }
  });

  it("reports only the HTTP status when the API refuses", async () => {
    const { impl } = fakeFetch({ message: SECRET }, 401);
    await assert.rejects(main({ env, fetchImpl: impl, log: () => {} }), (error) => {
      assert.equal(error.message, "API de gerenciamento respondeu HTTP 401");
      return true;
    });
  });

  it("asks for each missing variable without calling the API", async () => {
    const lines = [];
    const { impl, calls } = fakeFetch(goodConfig());
    const code = await main({
      env: { ...env, APP_ORIGIN: "" },
      fetchImpl: impl,
      log: (line) => lines.push(line),
    });
    assert.equal(code, 1);
    assert.deepEqual(lines, ["Defina APP_ORIGIN"]);
    assert.equal(calls.length, 0);
  });
});
