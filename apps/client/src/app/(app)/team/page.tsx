// Route /team: people, allocation, skills and invitations.

import type { Metadata } from "next";

import { RequirePermission } from "@/components/shared/require-permission";
import { TeamView } from "@/features/team/team-view";

export const metadata: Metadata = { title: "Team Members" };

export default function Page() {
  return (
    <RequirePermission permission="user:read">
      <TeamView />
    </RequirePermission>
  );
}
