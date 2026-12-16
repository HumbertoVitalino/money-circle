// Account domain: the cookie notice (intent 261211, FR5). The choice lives only in the
// `cookie_consent` cookie of the browser, never on the server, and carries the version of the
// notice it answered, so a new notice asks again (FR5.3). The notice is made by category: a
// category other than "necessary" only turns on after its own consent (FR5.4). Pure functions,
// no I/O.

/** The categories of cookies; today only "necessary" exists, a future one joins this union. */
export const COOKIE_CATEGORIES = ["necessary"] as const;
export type CookieCategory = (typeof COOKIE_CATEGORIES)[number];

export const COOKIE_CONSENT_COOKIE = "cookie_consent";
/** The version of the notice; a new one shows the notice again to who accepted an older one. */
export const COOKIE_NOTICE_VERSION = "2026-12-v1";
/** One year, in seconds: the choice holds for the next visits of this browser. */
export const COOKIE_CONSENT_MAX_AGE = 365 * 24 * 60 * 60;

export const COOKIE_CATEGORY_LABELS: Record<CookieCategory, string> = {
  necessary: "Necessários",
};

export interface CookieCatalogEntry {
  name: string;
  /** A few words for the notice's summary by category, e.g. "sessão de login". */
  label: string;
  purpose: string;
  category: CookieCategory;
  duration: string;
}

/** Every cookie the site writes today, as the notice and the privacy policy describe them. */
export const COOKIE_CATALOG: readonly CookieCatalogEntry[] = [
  {
    name: "sb-<projeto>-auth-token",
    label: "sessão de login",
    purpose: "Mantém você conectado à sua conta.",
    category: "necessary",
    duration: "400 dias",
  },
  {
    name: "session_meta",
    label: "dados da sessão",
    purpose: "Guarda o último uso da sessão e as versões dos textos legais que você aceitou.",
    category: "necessary",
    duration: "400 dias",
  },
  {
    name: "theme",
    label: "tema escolhido",
    purpose: "Lembra o tema que você escolheu (automático, claro ou escuro).",
    category: "necessary",
    duration: "365 dias",
  },
  {
    name: "invite_code",
    label: "código de convite",
    purpose: "Guarda o código de um convite aberto até você entrar na conta.",
    category: "necessary",
    duration: "1 hora",
  },
  {
    name: COOKIE_CONSENT_COOKIE,
    label: "esta escolha",
    purpose: "Guarda a sua resposta a este aviso de cookies.",
    category: "necessary",
    duration: "365 dias",
  },
];

/** The notice's summary: each category with the short labels of its cookies, in catalog order. */
export function cookieSummaryByCategory(
  catalog: readonly CookieCatalogEntry[] = COOKIE_CATALOG,
): { category: CookieCategory; label: string; cookies: string[] }[] {
  return COOKIE_CATEGORIES.map((category) => ({
    category,
    label: COOKIE_CATEGORY_LABELS[category],
    cookies: catalog.filter((entry) => entry.category === category).map((entry) => entry.label),
  })).filter((group) => group.cookies.length > 0);
}

export interface CookieConsent {
  version: string;
  categories: CookieCategory[];
}

function isCookieCategory(value: string): value is CookieCategory {
  return (COOKIE_CATEGORIES as readonly string[]).includes(value);
}

const VERSION_PATTERN = /^[0-9A-Za-z.-]+$/;

/** `<version>:<category>,<category>`, without repeated categories. */
export function serializeConsent(version: string, categories: readonly CookieCategory[]): string {
  if (!VERSION_PATTERN.test(version)) throw new Error(`Invalid cookie notice version: ${version}`);
  return `${version}:${[...new Set(categories)].join(",")}`;
}

/** The choice in a cookie value; anything malformed or with an unknown category is `null`. */
export function parseConsent(value: string | null | undefined): CookieConsent | null {
  if (typeof value !== "string") return null;
  const separator = value.indexOf(":");
  if (separator <= 0) return null;
  const version = value.slice(0, separator);
  if (!VERSION_PATTERN.test(version)) return null;
  const rest = value.slice(separator + 1);
  if (rest.length === 0) return null;
  const parts = rest.split(",");
  if (!parts.every(isCookieCategory)) return null;
  return { version, categories: [...new Set(parts)] };
}

/** Whether the notice must show: no valid choice yet, or a choice for another version. */
export function needsNotice(
  value: string | null | undefined,
  currentVersion: string = COOKIE_NOTICE_VERSION,
): boolean {
  const consent = parseConsent(value);
  return consent === null || consent.version !== currentVersion;
}

/**
 * Whether cookies of `category` may be used: "necessary" always (the site does not work without
 * them); any other only with its consent recorded for the current version of the notice.
 */
export function isCategoryAllowed(
  value: string | null | undefined,
  category: CookieCategory,
  currentVersion: string = COOKIE_NOTICE_VERSION,
): boolean {
  if (category === "necessary") return true;
  const consent = parseConsent(value);
  return (
    consent !== null && consent.version === currentVersion && consent.categories.includes(category)
  );
}
