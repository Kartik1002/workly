// Route /login. Public.

import type { Metadata } from "next";

import { AuthPage } from "@/features/auth/auth-page";
import { LoginForm } from "@/features/auth/login-form";
import { LoginHelp } from "@/features/auth/login-help";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthPage title="Sign in to Workly" footer={<LoginHelp />}>
      <LoginForm />
    </AuthPage>
  );
}
