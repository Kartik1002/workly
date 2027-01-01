// Route /invite: where an invitation link leads. Public.

import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";

import { InvitationView } from "@/features/auth/invitation-view";
import { OAuthResult } from "@/features/auth/oauth-result";

import logoMark from "../icon.svg";

export const metadata: Metadata = { title: "Join" };

export default function InvitePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src={logoMark} alt="" width={44} height={44} priority />
          <h1 className="text-xl font-semibold tracking-tight">Join your team on Workly</h1>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-xs">
          <Suspense><OAuthResult /></Suspense>
          <InvitationView />
        </div>
      </div>
    </main>
  );
}
