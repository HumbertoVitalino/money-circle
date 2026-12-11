// The current legal texts for the screens (server only): the catalog's version in force today in
// Brasília, read from disk and parsed into blocks (BR21.1, BR21.23).
import {
  currentVersion,
  LEGAL_DOCUMENT_PATHS,
  LEGAL_DOCUMENT_TITLES,
  type LegalDocumentKind,
} from "@/account/legal/catalog";
import { type LegalBlock, parseLegalMarkdown } from "@/account/legal/markdown";
import { readLegalDocument } from "@/account/legal/read-document";

export interface LegalDocumentScreenView {
  kind: LegalDocumentKind;
  title: string;
  href: string;
  version: string;
  effectiveFrom: string;
  blocks: LegalBlock[];
  /** Intent 261206, U7 (F8.2): what the current version starts to cover, or null. */
  whatChanged?: string | null;
}

export async function loadLegalDocument(
  kind: LegalDocumentKind,
  now: Date = new Date(),
): Promise<LegalDocumentScreenView> {
  const entry = currentVersion(kind, now);
  return {
    kind,
    title: LEGAL_DOCUMENT_TITLES[kind],
    href: LEGAL_DOCUMENT_PATHS[kind],
    version: entry.version,
    effectiveFrom: entry.effectiveFrom,
    whatChanged: entry.whatChanged ?? null,
    blocks: parseLegalMarkdown(await readLegalDocument(kind, entry.version)),
  };
}

export async function loadLegalDocuments(now: Date = new Date()) {
  const [policy, terms] = await Promise.all([
    loadLegalDocument("privacy-policy", now),
    loadLegalDocument("terms", now),
  ]);
  return { policy, terms };
}
