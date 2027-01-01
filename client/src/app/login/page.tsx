// Route /login. Public.

import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth/login-form";
import { OAuthButtons } from "@/features/auth/oauth-buttons";
import { OAuthResult } from "@/features/auth/oauth-result";

import logoMark from "../icon.svg";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src={logoMark} alt="" width={44} height={44} priority />
          <h1 className="text-xl font-semibold tracking-tight">Sign in to Workly</h1>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <Suspense><OAuthResult /></Suspense>
          <div className="space-y-4 peer-data-success:hidden">
            <LoginForm />
            <OAuthButtons />
          </div>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          No account, or forgot your password? Ask your administrator.
        </p>
      </div>
    </main>
  );
}
