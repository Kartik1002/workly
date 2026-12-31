// Route /: the overview. The role decides which dashboard it shows.

import type { Metadata } from "next";

import { Overview } from "@/features/dashboard/overview";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <Overview />;
}
