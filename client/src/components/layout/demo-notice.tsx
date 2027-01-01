// Tells visitors of a shared demo company what they can do there.

"use client";

import { Notice } from "@/components/shared/notice";
import { useCurrentUser } from "@/providers/session-provider";

export function DemoNotice() {
  const { organization } = useCurrentUser();
  if (!organization.isDemo) return null;
  return (
    <Notice tone="neutral">
      This is a shared demo with made-up data. Try out the tasks, and delete up to two tasks and two comments a day. Accounts, projects and settings cannot be changed. Other visitors see what you write.
    </Notice>
  );
}
