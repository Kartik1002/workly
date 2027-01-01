// What a person may do with a project or task. The API calculates it and the web app shows it.

import { z } from "zod";

import { PERMISSION_KEYS } from "../constants/permissions.js";

export const TASK_ACTIONS = [
  "EDIT",
  "ASSIGN",
  "SET_DEADLINE",
  "DELETE",
  "MANAGE_SUBTASKS",
  "COMMENT",
  "ATTACH",
  "LOG_TIME",
] as const;

export const TASK_STATUS_KEYS = ["BACKLOG", "ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "TESTING", "BLOCKED", "COMPLETED", "CANCELLED"] as const;
/** Nobody needs to work on these any more. */
export const CLOSED_TASK_STATUSES = ["COMPLETED", "CANCELLED"] as const satisfies readonly (typeof TASK_STATUS_KEYS)[number][];

/** What the signed-in person may do in one project. */
export const projectAccessSchema = z.object({ projectId: z.uuid(), permissions: z.array(z.enum(PERMISSION_KEYS)) });

/** What the signed-in person may do with one task, and the statuses they may move it to. */
export const taskAccessSchema = z.object({
  taskId: z.uuid(),
  actions: z.array(z.enum(TASK_ACTIONS)),
  statuses: z.array(z.enum(TASK_STATUS_KEYS)),
});

export type TaskAction = (typeof TASK_ACTIONS)[number];
export type TaskStatusKey = (typeof TASK_STATUS_KEYS)[number];
export type ProjectAccess = z.infer<typeof projectAccessSchema>;
export type TaskAccess = z.infer<typeof taskAccessSchema>;
