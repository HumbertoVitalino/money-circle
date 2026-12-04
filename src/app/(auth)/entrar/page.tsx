import type { Metadata } from "next";
import { signInNotice } from "@/app/account-messages";
import { resendConfirmation, signIn } from "../actions";
import { InviteBanner } from "../InviteBanner";
import { GoogleSignIn, type LinkNotice, SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Entrar · Orçabeto" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string; aviso?: string }>;
}) {
  const { link, aviso } = await searchParams;
  const notice: LinkNotice = link === "invalido" || link === "indisponivel" ? link : null;
  return (
    <>
      <InviteBanner />
      <SignInForm
        signInAction={signIn}
        resendAction={resendConfirmation}
        linkNotice={notice}
        notice={signInNotice(aviso)}
      />
      <GoogleSignIn />
    </>
  );
}
