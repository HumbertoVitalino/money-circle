import type { Metadata } from "next";
import { loadLegalDocuments } from "@/app/_server/legal-documents";
import { resendConfirmation, signUp } from "../actions";
import { InviteBanner } from "../InviteBanner";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Criar conta · Orçabeto" };

export default async function SignUpPage() {
  // U7 (BR21.1): the texts in force today, read before the account exists.
  const { policy, terms } = await loadLegalDocuments();
  return (
    <>
      <InviteBanner />
      <SignUpForm
        signUpAction={signUp}
        resendAction={resendConfirmation}
        policy={policy}
        terms={terms}
      />
    </>
  );
}
