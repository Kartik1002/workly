// Route /profile: the signed-in person's own record.

import type { Metadata } from "next";

import { OwnProfile } from "@/features/team/employee-page";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return <OwnProfile />;
}
