// What to do without an account or password. Depends on what this installation offers.

"use client";

import Link from "next/link";

import { useAuthOptions } from "@/hooks/use-session";

const LINK_CLASS = "font-medium text-primary hover:underline";

export function LoginHelp() {
  const { data: options } = useAuthOptions();
  // Also while loading and after an error: asking the administrator always works.
  if (!options) return <p>No account, or forgot your password? Ask your administrator.</p>;
  return (
    <div className="space-y-1">
      {options.canSendEmail
        ? <p><Link href="/forgot-password" className={LINK_CLASS}>Forgot your password?</Link></p>
        : <p>Forgot your password? Ask your administrator.</p>}
      <p>
        No account? Ask your administrator for an invitation
        {options.canSignUp && <>, or <Link href="/signup" className={LINK_CLASS}>register your company</Link></>}.
      </p>
    </div>
  );
}
