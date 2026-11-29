import type { Metadata } from "next";
import { resendConfirmation, signIn } from "../actions";
import { type LinkNotice, SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Entrar · Orçabeto" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const { link } = await searchParams;
  const notice: LinkNotice = link === "invalido" || link === "indisponivel" ? link : null;
  return <SignInForm signInAction={signIn} resendAction={resendConfirmation} linkNotice={notice} />;
}
