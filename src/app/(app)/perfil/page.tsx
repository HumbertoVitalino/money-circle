import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { orSessionEnded } from "@/app/_server/session-ended";
import { loadProfile } from "@/app/_server/use-cases";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { profileItems } from "@/ui-kit/extension-registry";
import { deleteAccountAction, signOutAction } from "./account-actions";
import { ProfileScreen } from "./ProfileScreen";

export const metadata: Metadata = { title: "Perfil · Orçabeto" };
export const dynamic = "force-dynamic";

/** T13 in U1: name and email; the next Units register their own items (contract 8). */
export default async function ProfilePage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const profile = await orSessionEnded(loadProfile(identity));

  return (
    <ProfileScreen
      displayName={profile.ok ? profile.value.displayName : identity.displayName}
      email={profile.ok ? profile.value.verifiedEmail : identity.verifiedEmail}
      items={profileItems().filter((item) => item.id !== "account")}
      signOutAction={signOutAction}
      deleteAccountAction={deleteAccountAction}
    />
  );
}
