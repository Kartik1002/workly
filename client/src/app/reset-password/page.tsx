// Route /reset-password: where the link from the email leads. Public.

import type { Metadata } from "next";

import { AuthPage } from "@/features/auth/auth-page";
import { ResetPasswordView } from "@/features/auth/reset-password-view";

export const metadata: Metadata = { title: "New password" };

export default function ResetPasswordPage() {
  return (
    <AuthPage title="Choose a new password">
      <ResetPasswordView />
    </AuthPage>
  );
}
