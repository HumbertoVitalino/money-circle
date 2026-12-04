import type { Metadata } from "next";
import { loadLegalDocument } from "@/app/_server/legal-documents";
import { LegalPage } from "../LegalPage";

export const metadata: Metadata = { title: "Termos de uso · Orçabeto" };

/** Public, without session (BR21.1, BR21.14): the version in force today. */
export default async function TermsPage() {
  return <LegalPage document={await loadLegalDocument("terms")} />;
}
