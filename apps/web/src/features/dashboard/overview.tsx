"use client";

import { Panel } from "@/components/shared/page";
import { LoadingRows } from "@/components/shared/states";
import { useCurrentUser } from "@/hooks/use-session";

import { AdminDashboard } from "./admin-dashboard";
import { EmployeeDashboard } from "./employee-dashboard";

export function Overview() {
  const { data: user } = useCurrentUser();

  if (!user) return <Panel><LoadingRows rows={8} /></Panel>;
  if (user.role !== "EMPLOYEE") return <AdminDashboard />;
  return <EmployeeDashboard firstName={user.name.split(" ")[0] ?? user.name} />;
}
