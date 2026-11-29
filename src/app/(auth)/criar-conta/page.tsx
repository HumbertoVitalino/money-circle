import type { Metadata } from "next";
import { resendConfirmation, signUp } from "../actions";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Criar conta · Orçabeto" };

export default function SignUpPage() {
  return <SignUpForm signUpAction={signUp} resendAction={resendConfirmation} />;
}
