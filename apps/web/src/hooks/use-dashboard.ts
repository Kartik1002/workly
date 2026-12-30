import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getAdminDashboard, getEmployeeDashboard, search } from "@/services/dashboard.service";

export function useAdminDashboard() {
  return useQuery({ queryKey: ["dashboard", "admin"], queryFn: getAdminDashboard });
}

export function useEmployeeDashboard() {
  return useQuery({ queryKey: ["dashboard", "employee"], queryFn: getEmployeeDashboard });
}

export function useSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => search(query),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
  });
}
