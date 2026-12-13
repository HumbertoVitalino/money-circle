import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { parseTheme, THEME_COOKIE } from "@/account/domain/theme";
import { orSessionEnded } from "@/app/_server/session-ended";
import { loadProfile } from "@/app/_server/use-cases";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { profileItems } from "@/ui-kit/extension-registry";
import { EXPORT_PROFILE_ITEM_ID } from "@/ui-kit/registrations/u5";
import {
  DELETE_ACCOUNT_PROFILE_ITEM_ID,
  SIGN_OUT_PROFILE_ITEM_ID,
  THEME_PROFILE_ITEM_ID,
} from "@/ui-kit/registrations/u7";
import { deleteAccountAction, setThemeAction, signOutAction } from "./account-actions";
import { DeleteAccountItem, FeedbackItem, SignOutItem, ThemeItem } from "./AccountItems";
import { ExportDataForm } from "./ExportDataForm";

export const metadata: Metadata = { title: "Perfil · Orçabeto" };
export const dynamic = "force-dynamic";

/** T13 in U1: name and email; the next Units register their own items (contract 8). */
export default async function ProfilePage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const profile = await orSessionEnded(loadProfile(identity));
  const items = profileItems().filter((item) => item.id !== "account");
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <>
      <header className="pt-6">
        <Link
          href="/inicio"
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Voltar
        </Link>
        <h1 className="pt-4 font-display text-[40px] leading-[46px] font-semibold tracking-tight">
          Perfil
        </h1>
      </header>
      <main className="pt-8">
        <dl className="rounded-lg bg-card px-4" data-testid="profile-details">
          <div className="border-b border-border py-3">
            <dt className="text-xs text-muted-foreground">Nome</dt>
            <dd className="text-[15px]" data-testid="profile-name">
              {profile.ok ? profile.value.displayName : identity.displayName}
            </dd>
          </div>
          <div className="py-3">
            <dt className="text-xs text-muted-foreground">Email</dt>
            <dd className="text-[15px]" data-testid="profile-email">
              {profile.ok ? profile.value.verifiedEmail : identity.verifiedEmail}
            </dd>
          </div>
        </dl>
        {items.length > 0 ? (
          <ul className="mt-6 rounded-lg bg-card px-4">
            {items.flatMap((item) => [
              // Intent 261213 (FR6): "Enviar sugestão ou relatar problema", just before "Sair".
              ...(item.id === SIGN_OUT_PROFILE_ITEM_ID
                ? [
                    <li key="feedback" className="border-b border-border py-3">
                      <FeedbackItem />
                    </li>,
                  ]
                : []),
              <li key={item.id} className="border-b border-border py-3 last:border-b-0">
                {item.id === EXPORT_PROFILE_ITEM_ID ? (
                  // U5 (F5): a form that posts to the export, never a link (NFR14.6).
                  <ExportDataForm label={item.label} action={item.href} />
                ) : item.id === THEME_PROFILE_ITEM_ID ? (
                  // U7 (F7.2): a radio group; the choice stays in this device only.
                  <ThemeItem theme={theme} setThemeAction={setThemeAction} />
                ) : item.id === SIGN_OUT_PROFILE_ITEM_ID ? (
                  <SignOutItem signOutAction={signOutAction} label={item.label} />
                ) : item.id === DELETE_ACCOUNT_PROFILE_ITEM_ID ? (
                  <DeleteAccountItem deleteAccountAction={deleteAccountAction} />
                ) : (
                  <Link
                    href={item.href}
                    data-testid={`profile-item-${item.id}`}
                    className={
                      item.destructive ? "block text-destructive" : "block text-foreground"
                    }
                  >
                    {item.label}
                  </Link>
                )}
              </li>,
            ])}
          </ul>
        ) : null}
      </main>
    </>
  );
}
