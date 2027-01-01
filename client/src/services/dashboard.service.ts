// API requests for the dashboards.

import { personalDashboardSchema, reportDashboardSchema } from "@workly/shared";

import { apiRequest, toQueryString } from "./api-client";

export interface ReportFilters {
  projectId?: string;
  from?: string;
  to?: string;
}

export function getReportDashboard(filters: ReportFilters) {
  return apiRequest(`/dashboard/reports${toQueryString({ ...filters })}`, reportDashboardSchema);
}

export function getPersonalDashboard(projectId?: string) {
  return apiRequest(`/dashboard/me${toQueryString({ projectId })}`, personalDashboardSchema);
}
