import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readPrivacyFor } from "@/app/_server/account-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { BackLink } from "../../PanelLink";
import { ScreenHeader } from "../../ScreenHeader";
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
      <BackLink href="/perfil" label="Perfil" testId="back-link" />
      <ScreenHeader title="Privacidade e dados" underBackLink />
      <main className="pt-6 pb-12">{view.ok ? <PrivacyScreen view={view.value} /> : null}</main>
    </>
  );
}
