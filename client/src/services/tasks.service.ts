// API requests for tasks, subtasks, comments, files and the trash.

import {
  attachmentLinkSchema,
  attachmentSchema,
  commentPageSchema,
  commentSchema,
  type CreateSubtaskInput,
  type CreateTaskInput,
  deletedTaskPageSchema,
  projectActivityPageSchema,
  type PurgeTaskInput,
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

export const taskExportPath = (filters: TaskListFilters) => `/tasks/export${toQueryString(toParams(filters))}` as const;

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

export function addBlocker(taskId: string, blockerId: string) {
  return apiRequest(`/tasks/${taskId}/blockers`, taskDetailsSchema, { method: "POST", body: { blockerId } });
}

export function removeBlocker(taskId: string, blockerId: string) {
  return apiRequest(`/tasks/${taskId}/blockers/${blockerId}`, taskDetailsSchema, { method: "DELETE" });
}

export function listDeletedTasks(page: number, pageSize: number) {
  return apiRequest(`/tasks/trash${toQueryString({ page, pageSize })}`, deletedTaskPageSchema);
}

export function restoreTask(id: string) {
  return apiRequest(`/tasks/${id}/restore`, taskDetailsSchema, { method: "POST" });
}

export function purgeTask(id: string, input: PurgeTaskInput) {
  return apiRequest(`/tasks/${id}/purge`, z.null(), { method: "POST", body: input });
}

export interface CommentValues {
  body: string;
  mentionIds: string[];
}

export function listComments(taskId: string, page: number, pageSize: number) {
  return apiRequest(`/tasks/${taskId}/comments${toQueryString({ page, pageSize })}`, commentPageSchema);
}

export function addComment(taskId: string, input: CommentValues) {
  return apiRequest(`/tasks/${taskId}/comments`, commentSchema, { method: "POST", body: input });
}

export function updateComment(taskId: string, commentId: string, input: CommentValues) {
  return apiRequest(`/tasks/${taskId}/comments/${commentId}`, commentSchema, { method: "PATCH", body: input });
}

export function deleteComment(taskId: string, commentId: string) {
  return apiRequest(`/tasks/${taskId}/comments/${commentId}`, z.null(), { method: "DELETE" });
}

export function listAttachments(taskId: string) {
  return apiRequest(`/tasks/${taskId}/attachments`, z.array(attachmentSchema));
}

/** The type is left out on purpose: the API reads it from the name and the contents. */
export function uploadAttachment(taskId: string, file: File) {
  return apiRequest(`/tasks/${taskId}/attachments${toQueryString({ fileName: file.name })}`, attachmentSchema, {
    method: "POST",
    body: file.slice(),
  });
}

export function getAttachmentLink(taskId: string, attachmentId: string) {
  return apiRequest(`/tasks/${taskId}/attachments/${attachmentId}/link`, attachmentLinkSchema);
}

export function deleteAttachment(taskId: string, attachmentId: string) {
  return apiRequest(`/tasks/${taskId}/attachments/${attachmentId}`, z.null(), { method: "DELETE" });
}
