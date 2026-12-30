import {
  type CreateSubtaskInput,
  type CreateTaskInput,
  deletedTaskPageSchema,
  projectActivityPageSchema,
  taskBoardSchema,
  taskDetailsSchema,
  taskPageSchema,
  type UpdateSubtaskInput,
  type UpdateTaskInput,
} from "@workly/shared";
import { z } from "zod";

import type { TaskFilters, TaskListFilters } from "@/types/task";

import { apiRequest, toQueryString } from "./api-client";

const toParams = ({ mine, ...filters }: TaskFilters) => ({ ...filters, mine: mine ? "true" : undefined });

export function listTasks(filters: TaskListFilters = {}) {
  return apiRequest(`/tasks${toQueryString(toParams(filters))}`, taskPageSchema);
}

export function getTaskBoard(filters: TaskFilters, limit: number) {
  return apiRequest(`/tasks/board${toQueryString({ ...toParams(filters), limit })}`, taskBoardSchema);
}

export function getTask(id: string) {
  return apiRequest(`/tasks/${id}`, taskDetailsSchema);
}

export function listTaskActivity(id: string, page: number, pageSize: number) {
  return apiRequest(`/tasks/${id}/activity${toQueryString({ page, pageSize })}`, projectActivityPageSchema);
}

export function createTask(input: CreateTaskInput) {
  return apiRequest("/tasks", taskDetailsSchema, { method: "POST", body: input });
}

export function updateTask(id: string, input: UpdateTaskInput) {
  return apiRequest(`/tasks/${id}`, taskDetailsSchema, { method: "PATCH", body: input });
}

export function deleteTask(id: string) {
  return apiRequest(`/tasks/${id}`, z.null(), { method: "DELETE" });
}

export function createSubtask(taskId: string, input: CreateSubtaskInput) {
  return apiRequest(`/tasks/${taskId}/subtasks`, taskDetailsSchema, { method: "POST", body: input });
}

export function updateSubtask(taskId: string, subtaskId: string, input: UpdateSubtaskInput) {
  return apiRequest(`/tasks/${taskId}/subtasks/${subtaskId}`, taskDetailsSchema, { method: "PATCH", body: input });
}

export function deleteSubtask(taskId: string, subtaskId: string) {
  return apiRequest(`/tasks/${taskId}/subtasks/${subtaskId}`, taskDetailsSchema, { method: "DELETE" });
}

export function listDeletedTasks(page: number, pageSize: number) {
  return apiRequest(`/tasks/trash${toQueryString({ page, pageSize })}`, deletedTaskPageSchema);
}

export function restoreTask(id: string) {
  return apiRequest(`/tasks/${id}/restore`, taskDetailsSchema, { method: "POST" });
}
