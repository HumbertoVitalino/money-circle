// The public page of a legal text (/politica-de-privacidade, /termos-de-uso): the brand, the text
// of the version in force and the way back to "Entrar".
import Link from "next/link";
import type { LegalDocumentScreenView } from "@/app/_server/legal-documents";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { LegalText } from "@/ui-kit/LegalDocumentDialog/LegalText";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export function LegalPage({ document }: { document: LegalDocumentScreenView }) {
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-4 pt-12 pb-6">
        <BrandLockup />
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center self-start type-label text-accent-ink underline-offset-4 hover:underline"
        >
          Voltar para Entrar
        </Link>
      </header>
      <main className="pb-12" data-testid={`legal-page-${document.kind}`}>
        <LegalText blocks={document.blocks} />
      </main>
    </AppShell>
  );
}
