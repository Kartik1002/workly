// API requests for time entries and the time report.

import { type LogTimeInput, timeByTaskPageSchema, timeEntryPageSchema, timeEntrySchema, timeReportSchema } from "@workly/shared";
import { z } from "zod";

import { apiRequest, toQueryString } from "./api-client";

export interface TimeFilters {
  projectId?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export function listTaskTime(taskId: string, page: number, pageSize: number) {
  return apiRequest(`/tasks/${taskId}/time${toQueryString({ page, pageSize })}`, timeEntryPageSchema);
}

export function logTime(taskId: string, input: LogTimeInput) {
  return apiRequest(`/tasks/${taskId}/time`, timeEntrySchema, { method: "POST", body: input });
}

export function deleteTimeEntry(taskId: string, entryId: string) {
  return apiRequest(`/tasks/${taskId}/time/${entryId}`, z.null(), { method: "DELETE" });
}

export function getTimeReport(filters: TimeFilters) {
  return apiRequest(`/reports/time${toQueryString({ ...filters })}`, timeReportSchema);
}

export const timeExportPath = (filters: TimeFilters) => `/reports/time/export${toQueryString({ ...filters })}` as const;

export function listTimeByTask(filters: TimeFilters, page: number, pageSize: number) {
  return apiRequest(`/reports/time/tasks${toQueryString({ ...filters, page, pageSize })}`, timeByTaskPageSchema);
}
