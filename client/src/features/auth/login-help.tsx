// What to do without an account or password. Depends on whether this installation can send email.

"use client";

import Link from "next/link";

import { useAuthOptions } from "@/hooks/use-session";

export const LINK_CLASS = "font-medium text-primary hover:underline";

export function LoginHelp() {
  const { data: options } = useAuthOptions();
  // Also while loading and after an error: asking the administrator always works.
  if (!options?.canSendEmail) return <p>No account, or forgot your password? Ask your administrator.</p>;
  return (
    <div className="space-y-1">
      <p><Link href="/forgot-password" className={LINK_CLASS}>Forgot your password?</Link></p>
      <p>No account? Ask your administrator for an invitation.</p>
    </div>
  );
}
