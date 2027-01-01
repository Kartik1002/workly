// Route /signup/confirm: where the link from the email leads. Public.

import type { Metadata } from "next";

import { AuthPage } from "@/features/auth/auth-page";
import { ConfirmSignUpView } from "@/features/auth/confirm-sign-up-view";

export const metadata: Metadata = { title: "Register a company" };

export default function ConfirmSignUpPage() {
  return (
    <AuthPage title="Set up your company">
      <ConfirmSignUpView />
    </AuthPage>
  );
}
