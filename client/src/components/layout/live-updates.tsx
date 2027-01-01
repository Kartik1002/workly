// Keeps the signed-in pages up to date. Shows nothing itself, so a check never draws the page again.

"use client";

import { useLiveUpdates } from "@/hooks/use-live-updates";

export function LiveUpdates() {
  useLiveUpdates();
  return null;
}
