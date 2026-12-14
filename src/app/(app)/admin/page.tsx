import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { seriesDaysFrom } from "@/admin-insights/domain/metrics";
import { loadAdminPanelFor } from "@/app/_server/admin-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { AdminPanel } from "./AdminPanel";

export const metadata: Metadata = {
  title: "Painel administrativo · Orçabeto",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * The administrator's panel (intent 261213-pre-release-admin, FR3.1). The proxy already asks for
 * the session and the acceptance in force; the database decides who is an administrator. Anyone
 * else, signed in or not, gets "página não encontrada" (404), exactly as an address that does not
 * exist. The series window comes from `?dias=90` (30 by default). No screen links here (FR3.2).
 */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) notFound();
  const days = seriesDaysFrom((await searchParams).dias);
  const { correlationId } = await requestMeta();
  const panel = await orSessionEnded(loadAdminPanelFor(identity, days, { correlationId }));
  if (!panel.ok) notFound();
  return <AdminPanel panel={panel.value} />;
}
