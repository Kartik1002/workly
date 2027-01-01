// Route /forgot-password: asks for a link by email. Public.

import type { Metadata } from "next";
import Link from "next/link";

import { AuthPage } from "@/features/auth/auth-page";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Forgot your password?" footer={<Link href="/login" className="font-medium text-primary hover:underline">Back to sign in</Link>}>
      <ForgotPasswordForm />
    </AuthPage>
  );
}
