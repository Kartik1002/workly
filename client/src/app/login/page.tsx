// Route /login. Public.

import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPage } from "@/features/auth/auth-page";
import { LoginForm } from "@/features/auth/login-form";
import { LoginHelp } from "@/features/auth/login-help";
import { OAuthButtons } from "@/features/auth/oauth-buttons";
import { OAuthResult } from "@/features/auth/oauth-result";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthPage title="Sign in to Workly" footer={<LoginHelp />}>
      <Suspense><OAuthResult /></Suspense>
      <div className="space-y-4 peer-data-success:hidden">
        <LoginForm />
        <OAuthButtons />
      </div>
    </AuthPage>
  );
}
