"use client";

import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { PersonalDashboard } from "./personal-dashboard";
import { ReportDashboard } from "./report-dashboard";

/** The API checks `report:view` again before it answers with reports. */
export function Overview() {
  const user = useCurrentUser();
  const canViewReports = usePermission("report:view");

  if (canViewReports) return <ReportDashboard />;
  return <PersonalDashboard firstName={user.name.split(" ")[0] ?? user.name} />;
}
