// Route /status: a public page for checking the connection.

import type { Metadata } from "next";
import Image from "next/image";

import { SystemStatusCard } from "@/features/system-status/system-status-card";

import logoMark from "../icon.svg";

export const metadata: Metadata = { title: "System status" };

/** Shows whether the browser can reach the API and the API can reach the database. */
export default function StatusPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <div className="flex items-center gap-3">
        <Image src={logoMark} alt="" width={40} height={40} />
        <h1 className="text-2xl font-semibold tracking-tight">Workly</h1>
      </div>
      <SystemStatusCard />
    </main>
  );
}
