// Route /time: the time report. Without `report:view` the API only answers about the person who asks.

import type { Metadata } from "next";

import { TimeView } from "@/features/time/time-view";

export const metadata: Metadata = { title: "Time" };

export default function Page() {
  return <TimeView />;
}
