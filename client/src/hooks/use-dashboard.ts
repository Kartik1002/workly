// TanStack Query hooks for the two dashboards.

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getPersonalDashboard, getReportDashboard, type ReportFilters } from "@/services/dashboard.service";

export function useReportDashboard(filters: ReportFilters, enabled: boolean) {
  return useQuery({
    queryKey: ["dashboard", "reports", filters],
    queryFn: () => getReportDashboard(filters),
    // Keeps the current numbers on screen while a new filter loads.
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePersonalDashboard(projectId?: string) {
  return useQuery({
    queryKey: ["dashboard", "me", projectId],
    queryFn: () => getPersonalDashboard(projectId),
    placeholderData: keepPreviousData,
  });
}
