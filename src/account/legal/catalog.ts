// The catalog of the legal texts (LegalDocumentVersion, BR21.23, security-design §3). Each version
// is a Markdown file under src/account/legal/<kind>/<version>.md, published with the product and
// never changed: a new text is a new version with its own effective date. The current version of
// each kind is the one with the latest effectiveFrom already reached in Brasília (BR21.4); a
// version with a future date only counts from that day. The contact email for requests is not
// here: it comes from PRIVACY_CONTACT_EMAIL (BR21.14, Q4).
import { type CivilDate, civilDateInSaoPaulo } from "@/shared-kernel/month-ref";

export type LegalDocumentKind = "privacy-policy" | "terms";

export interface LegalDocumentVersion {
  kind: LegalDocumentKind;
  /** Stable identifier, e.g. "2026-12-v1"; also the file name. */
  version: string;
  /** Civil date in Brasília from which this version is the current one. */
  effectiveFrom: CivilDate;
  /**
   * Intent 261206, U7 (F8.2): what this version starts to cover, said on "Antes de começar" to
   * who accepted an earlier one.
   */
  whatChanged?: string;
}

export const LEGAL_DOCUMENT_TITLES: Record<LegalDocumentKind, string> = {
  "privacy-policy": "Política de privacidade",
  terms: "Termos de uso",
};

/** The public pages of the current texts (BR21.1, NFR7.19). */
export const LEGAL_DOCUMENT_PATHS: Record<LegalDocumentKind, string> = {
  "privacy-policy": "/politica-de-privacidade",
  terms: "/termos-de-uso",
};

export const LEGAL_DOCUMENTS: readonly LegalDocumentVersion[] = [
  { kind: "privacy-policy", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
  { kind: "terms", version: "2026-12-v1", effectiveFrom: "2026-12-01" },
  // Intent 261206, U7 (BR3.1, Q8): the policy covers income, starting wealth, savings, VR/VA and
  // shared cards; the terms do not change. Reviewed by the product owner before production.
  {
    kind: "privacy-policy",
    version: "2026-12-v2",
    effectiveFrom: "2026-12-10",
    whatChanged:
      "A política agora trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado.",
  },
  // Intent 261211 (FR6.1, FR6.2): the policy gains the "Cookies" section the cookie notice links
  // to; the terms do not change. Reviewed by the product owner before production.
  {
    kind: "privacy-policy",
    version: "2026-12-v3",
    effectiveFrom: "2026-12-11",
    whatChanged: "A política agora explica os cookies que o Orçabeto usa.",
  },
];

/** The versions a person must have accepted to use the product. */
export interface CurrentVersions {
  policyVersion: string;
  termsVersion: string;
}

/** The current version of `kind` at `now` (BR21.4, BR21.23). */
export function currentVersion(
  kind: LegalDocumentKind,
  now: Date,
  catalog: readonly LegalDocumentVersion[] = LEGAL_DOCUMENTS,
): LegalDocumentVersion {
  const today = civilDateInSaoPaulo(now);
  const reached = catalog
    .filter((entry) => entry.kind === kind && entry.effectiveFrom <= today)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const current = reached[0];
  // The catalog always has a version in force (entities.md); a missing one is a publishing bug.
  if (!current) throw new Error(`No ${kind} version in force`);
  return current;
}

export function currentVersions(
  now: Date,
  catalog: readonly LegalDocumentVersion[] = LEGAL_DOCUMENTS,
): CurrentVersions {
  return {
    policyVersion: currentVersion("privacy-policy", now, catalog).version,
    termsVersion: currentVersion("terms", now, catalog).version,
  };
}

/** Whether `version` is a published version of `kind` (used before reading its file). */
export function isPublishedVersion(
  kind: LegalDocumentKind,
  version: string,
  catalog: readonly LegalDocumentVersion[] = LEGAL_DOCUMENTS,
): boolean {
  return catalog.some((entry) => entry.kind === kind && entry.version === version);
}
