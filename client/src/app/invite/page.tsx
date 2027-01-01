// Route /invite: where an invitation link leads. Public.

import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPage } from "@/features/auth/auth-page";
import { InvitationView } from "@/features/auth/invitation-view";
import { OAuthResult } from "@/features/auth/oauth-result";

export const metadata: Metadata = { title: "Join" };

export default function InvitePage() {
  return (
    <AuthPage title="Join your team on Workly">
      <Suspense><OAuthResult /></Suspense>
      <InvitationView />
    </AuthPage>
  );
}
