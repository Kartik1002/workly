// Hides a page from people without a permission. For convenience only: the API checks again.

"use client";

import type { Permission } from "@workly/shared";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";

import { usePermission } from "@/providers/session-provider";

import { Panel } from "./page";
import { EmptyState } from "./states";

/** Replaces a page the person has no use for, for example after following an old link. */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  if (usePermission(permission)) return children;
  return (
    <Panel>
      <EmptyState icon={Lock} title="You do not have access to this page" description="Ask an administrator if you need it." />
    </Panel>
  );
}
