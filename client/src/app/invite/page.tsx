// Route /invite: where an invitation link leads. Public.

import type { Metadata } from "next";

import { AuthPage } from "@/features/auth/auth-page";
import { InvitationView } from "@/features/auth/invitation-view";

export const metadata: Metadata = { title: "Join" };

export default function InvitePage() {
  return (
    <AuthPage title="Join your team on Workly">
      <InvitationView />
    </AuthPage>
  );
}
