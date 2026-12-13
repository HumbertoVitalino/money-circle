import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_MAX_AGE,
  COOKIE_NOTICE_VERSION,
  serializeConsent,
} from "../../src/account/domain/cookie-consent";

// Intent 261211 (NFR5): the browser state with the cookie notice already accepted for the host of
// `baseURL`, as `use.storageState` of playwright.config.ts and playwright.homologacao.config.ts,
// so the existing specs never meet the notice. The specs of the notice start from a clean context
// (e2e/landing/cookie-notice.spec.ts).
export interface ConsentStorageState {
  cookies: {
    name: string;
    value: string;
    domain: string;
    path: string;
    expires: number;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "Lax";
  }[];
  origins: never[];
}

export function consentStorageState(baseURL: string | undefined): ConsentStorageState {
  if (!baseURL) return { cookies: [], origins: [] };
  const url = new URL(baseURL);
  return {
    cookies: [
      {
        name: COOKIE_CONSENT_COOKIE,
        value: serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"]),
        domain: url.hostname,
        path: "/",
        expires: Math.floor(Date.now() / 1000) + COOKIE_CONSENT_MAX_AGE,
        httpOnly: false,
        secure: url.protocol === "https:",
        sameSite: "Lax",
      },
    ],
    origins: [],
  };
}
