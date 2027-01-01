// Route /signup: registers a company. Public.

import type { Metadata } from "next";
import Link from "next/link";

import { AuthPage } from "@/features/auth/auth-page";
import { SignUpForm } from "@/features/auth/sign-up-form";

export const metadata: Metadata = { title: "Register a company" };

export default function SignUpPage() {
  return (
    <AuthPage
      title="Register your company"
      footer={<p>Does your company use Workly already? Ask for an invitation, or <Link href="/login" className="font-medium text-primary hover:underline">sign in</Link>.</p>}
    >
      <SignUpForm />
    </AuthPage>
  );
}
