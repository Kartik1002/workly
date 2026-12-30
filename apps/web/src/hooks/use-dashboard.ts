import { useQuery } from "@tanstack/react-query";

import { getAdminDashboard, getEmployeeDashboard } from "@/services/dashboard.service";

export function useAdminDashboard() {
  return useQuery({ queryKey: ["dashboard", "admin"], queryFn: getAdminDashboard });
}

export function useEmployeeDashboard() {
  return useQuery({ queryKey: ["dashboard", "employee"], queryFn: getEmployeeDashboard });
}
