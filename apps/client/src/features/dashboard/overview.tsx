// Chooses the dashboard: reports for people with report:view, the personal one for everyone else.

"use client";

import dynamic from "next/dynamic";

import { LoadingRows } from "@/components/shared/states";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { PersonalDashboard } from "./personal-dashboard";

/** Apart from the rest, because of the chart library. Most people never see a chart, and the sidebar preloads this page. */
const ReportDashboard = dynamic(() => import("./report-dashboard").then((file) => file.ReportDashboard), {
  loading: () => <LoadingRows rows={6} />,
});

/** The API checks `report:view` again before it answers with reports. */
export function Overview() {
  const user = useCurrentUser();
  const canViewReports = usePermission("report:view");

  if (canViewReports) return <ReportDashboard />;
  return <PersonalDashboard firstName={user.name.split(" ")[0] ?? user.name} />;
}
