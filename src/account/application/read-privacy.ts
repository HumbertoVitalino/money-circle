// Account application: "Privacidade e dados" in the Perfil (F7.3, BR21.14). The links of the
// current texts, "Você aceitou em DD/MM/AAAA" with the versions of the latest acceptance, the
// contact email for requests (from PRIVACY_CONTACT_EMAIL, not from the versioned text, Q4) and
// the 15-day answer, the same as written in the policy.
import {
  currentVersion,
  LEGAL_DOCUMENT_PATHS,
  LEGAL_DOCUMENT_TITLES,
  type LegalDocumentKind,
  type LegalDocumentVersion,
} from "@/account/legal/catalog";
import type { PolicyAcceptanceRepository } from "@/account/infrastructure/policy-acceptance-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok } from "@/shared-kernel/result";

export const ANSWER_DAYS = 15;

export interface PrivacyDocument {
  kind: LegalDocumentKind;
  title: string;
  version: string;
  href: string;
}

export interface PrivacyView {
  documents: PrivacyDocument[];
  latest: { policyVersion: string; termsVersion: string; acceptedAt: Date } | null;
  contactEmail: string | null;
  answerDays: number;
}

export interface ReadPrivacyDeps {
  personId: string;
  acceptances: PolicyAcceptanceRepository;
  /** PRIVACY_CONTACT_EMAIL of the environment; null when not configured. */
  contactEmail: string | null;
  now?: () => Date;
  catalog?: readonly LegalDocumentVersion[];
}

export async function readPrivacy(deps: ReadPrivacyDeps): Promise<Result<PrivacyView>> {
  const now = deps.now?.() ?? new Date();
  const kinds: LegalDocumentKind[] = ["privacy-policy", "terms"];
  const documents = kinds.map((kind) => ({
    kind,
    title: LEGAL_DOCUMENT_TITLES[kind],
    version: currentVersion(kind, now, deps.catalog).version,
    href: LEGAL_DOCUMENT_PATHS[kind],
  }));
  const latest = await deps.acceptances.findLatest(deps.personId);
  const contactEmail = deps.contactEmail?.trim() ? deps.contactEmail.trim() : null;
  return ok({
    documents,
    latest: latest
      ? {
          policyVersion: latest.policyVersion,
          termsVersion: latest.termsVersion,
          acceptedAt: latest.acceptedAt,
        }
      : null,
    contactEmail,
    answerDays: ANSWER_DAYS,
  });
}
