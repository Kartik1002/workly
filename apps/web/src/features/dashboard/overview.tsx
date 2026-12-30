"use client";

import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { AdminDashboard } from "./admin-dashboard";
import { EmployeeDashboard } from "./employee-dashboard";

export function Overview() {
  const user = useCurrentUser();
  const canViewReports = usePermission("report:view");

  if (canViewReports) return <AdminDashboard />;
  return <EmployeeDashboard firstName={user.name.split(" ")[0] ?? user.name} />;
}
