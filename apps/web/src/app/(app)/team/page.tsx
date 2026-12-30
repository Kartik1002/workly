import type { Metadata } from "next";

import { TeamView } from "@/features/team/team-view";

export const metadata: Metadata = { title: "Team Members" };

export default function Page() {
  return <TeamView />;
}
