// TanStack Query hooks for time entries and the time report.

import type { LogTimeInput } from "@workly/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import * as time from "@/services/time.service";

import { useAppMutation } from "./use-app-mutation";

export function useTaskTime(taskId: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["time", "task", taskId, page, pageSize],
    queryFn: () => time.listTaskTime(taskId, page, pageSize),
    placeholderData: keepPreviousData,
  });
}

export function useLogTime(taskId: string) {
  return useAppMutation({ mutationFn: (input: LogTimeInput) => time.logTime(taskId, input), successMessage: "Time logged" });
}

export function useDeleteTimeEntry(taskId: string) {
  return useAppMutation({ mutationFn: (entryId: string) => time.deleteTimeEntry(taskId, entryId), successMessage: "Time removed" });
}

export function useTimeReport(filters: time.TimeFilters, enabled: boolean) {
  return useQuery({ queryKey: ["time", "report", filters], queryFn: () => time.getTimeReport(filters), placeholderData: keepPreviousData, enabled });
}

export function useTimeByTask(filters: time.TimeFilters, page: number, pageSize: number, enabled: boolean) {
  return useQuery({
    queryKey: ["time", "tasks", filters, page, pageSize],
    queryFn: () => time.listTimeByTask(filters, page, pageSize),
    placeholderData: keepPreviousData,
    enabled,
  });
}
