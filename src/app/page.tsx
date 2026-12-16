import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getIdentity, type Identity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { errorTypeOf, writeLog } from "@/platform/log/logger";
import { LANDING_META } from "./_landing/landing-content";
import { LandingPage } from "./_landing/LandingPage";
import { rootDestination } from "./_landing/root-destination";
import { requestMeta } from "./_server/request";

// Intent 261211 (FR1.1, FR1.2, FR4.1, FR4.3): the root address. A visitor without a session sees
// the landing page; a person with a session goes to the panel, which sends to the welcome when it
// applies (intent 261206, U4: BR2.1, BR5.1). The share image is src/app/opengraph-image.tsx and
// the absolute addresses come from metadataBase (APP_ORIGIN, src/app/layout.tsx).
export const metadata: Metadata = {
  title: { absolute: LANDING_META.title },
  description: LANDING_META.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Orçabeto",
    url: "/",
    title: LANDING_META.title,
    description: LANDING_META.description,
  },
  twitter: {
    card: "summary_large_image",
    title: LANDING_META.title,
    description: LANDING_META.description,
  },
};

export const dynamic = "force-dynamic";

async function identityOfRequest(): Promise<Identity | null> {
  try {
    return await getIdentity(await nextCookieJar());
  } catch (error) {
    // Auth unavailable: the visitor still sees the public page (as the proxy does for "/"); the
    // panel itself asks again and shows its own error state. Only the error type is logged.
    const { correlationId } = await requestMeta();
    writeLog({
      level: "warn",
      correlationId,
      route: "page:root",
      outcome: "unexpected",
      errorType: errorTypeOf(error),
      durationMs: 0,
    });
    return null;
  }
}

export default async function RootPage() {
  const destination = rootDestination(await identityOfRequest());
  if (destination.kind === "redirect") redirect(destination.to);
  // The contact email of "Ainda com dúvidas?" is the existing PRIVACY_CONTACT_EMAIL (BR21.14).
  return <LandingPage contactEmail={process.env.PRIVACY_CONTACT_EMAIL?.trim() || null} />;
}
