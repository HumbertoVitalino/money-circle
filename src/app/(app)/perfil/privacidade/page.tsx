import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { readPrivacyFor } from "@/app/_server/account-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { PrivacyScreen } from "./PrivacyScreen";

export const metadata: Metadata = { title: "Privacidade e dados · Orçabeto" };
export const dynamic = "force-dynamic";

/** F7.3 (BR21.14): the current texts, the latest acceptance, the rights and the request channel. */
export default async function PrivacyPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const view = await orSessionEnded(readPrivacyFor(identity));

  return (
    <>
      <header className="pt-6">
        <Link
          href="/perfil"
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Perfil
        </Link>
        <div className="flex items-center justify-between gap-4 pt-2">
          <h1 className="type-title">Privacidade e dados</h1>
          <ThemeToggle />
        </div>
      </header>
      <main className="pt-6 pb-12">{view.ok ? <PrivacyScreen view={view.value} /> : null}</main>
    </>
  );
}
