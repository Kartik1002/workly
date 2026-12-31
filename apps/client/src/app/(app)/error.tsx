// Shown when a page inside the app crashes while rendering. Failed API requests are handled by each view instead.

"use client";

import { Panel } from "@/components/shared/page";
import { ErrorState } from "@/components/shared/states";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Panel>
      <ErrorState error={new Error("Something went wrong on this page.")} onRetry={reset} />
    </Panel>
  );
}
