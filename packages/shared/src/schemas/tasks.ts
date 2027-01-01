// Tasks, subtasks, the board and the trash.

import { z } from "zod";

import { TASK_ACTIONS, TASK_STATUS_KEYS } from "./access.js";
import { pageOf, pageQueryFields } from "./pagination.js";
import { personSchema } from "./projects.js";
import { namedItemSchema } from "./skills.js";
import { trashRetentionSchema } from "./trash.js";
import { idSchema } from "./users.js";
import { TASK_PRIORITY_KEYS, taskRefSchema } from "./workload.js";

export const TASK_TYPE_KEYS = ["TASK", "BUG", "IMPROVEMENT", "DESIGN", "TEST", "DOCUMENTATION"] as const;
export const SUBTASK_STATUS_KEYS = ["TODO", "IN_PROGRESS", "COMPLETED"] as const;
export const TASK_SORT_FIELDS = ["title", "project", "priority", "status", "dueDate", "createdAt"] as const;
/** Value of the assignee filter that finds tasks without one. */
export const UNASSIGNED = "none";
export const MAX_SUBTASKS = 100;
export const MAX_BLOCKERS = 20;
/** Cards per column on the board, and how many "Show more" can reach. */
export const BOARD_COLUMN_LIMIT = 25;
export const BOARD_COLUMN_MAX = 200;
const MAX_ESTIMATE_MINUTES = 1000 * 60;

// ---------- Responses ----------

export const taskSchema = taskRefSchema.extend({
  type: z.enum(TASK_TYPE_KEYS),
  status: z.enum(TASK_STATUS_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  project: namedItemSchema.extend({ key: z.string(), isArchived: z.boolean() }),
  /** The one person responsible. */
  assignee: personSchema.nullable(),
  collaborators: z.array(personSchema),
  /** Reviews or tests the result. */
  reviewer: personSchema.nullable(),
  dueDate: z.iso.date().nullable(),
  createdAt: z.iso.datetime(),
  subtaskCount: z.number(),
  completedSubtaskCount: z.number(),
  /** Unfinished tasks that must be done first. While there are any, this task cannot be completed. */
  openBlockerCount: z.number(),
  /** What the signed-in person may do with it, and the statuses they may move it to. Empty in an archived project. */
  access: z.object({ actions: z.array(z.enum(TASK_ACTIONS)), statuses: z.array(z.enum(TASK_STATUS_KEYS)) }),
});

export const taskPageSchema = pageOf(taskSchema);

/** One column per status, in workflow order, each with its first cards and its full count. */
export const taskBoardSchema = z.array(
  z.object({ status: z.enum(TASK_STATUS_KEYS), total: z.number(), tasks: z.array(taskSchema) }),
);

export const subtaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: z.enum(SUBTASK_STATUS_KEYS),
  owner: personSchema.nullable(),
  /** Owners may update their own subtask, even when the rest of the list is not theirs to change. */
  canSetStatus: z.boolean(),
});

/** The other task in a dependency. */
export const linkedTaskSchema = taskRefSchema.extend({ status: z.enum(TASK_STATUS_KEYS) });

export const taskDetailsSchema = taskSchema.extend({
  description: z.string(),
  feature: namedItemSchema.nullable(),
  /** Its own milestone, or that of its feature. */
  milestone: namedItemSchema.nullable(),
  startDate: z.iso.date().nullable(),
  /** The first due date, or null when it never had one. */
  originalDueDate: z.iso.date().nullable(),
  /** Set when the task is completed, and cleared when it is reopened. */
  completedAt: z.iso.datetime().nullable(),
  estimateMinutes: z.number().nullable(),
  /** Time that everyone logged on it together. */
  loggedMinutes: z.number(),
  createdBy: personSchema,
  updatedBy: personSchema,
  updatedAt: z.iso.datetime(),
  subtasks: z.array(subtaskSchema),
  /** What must be finished before this task, and what waits for it. Without tasks in the trash. */
  blockedBy: z.array(linkedTaskSchema),
  blocking: z.array(linkedTaskSchema),
});

export const deletedTaskSchema = taskRefSchema.extend({
  status: z.enum(TASK_STATUS_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  project: namedItemSchema,
  deletedBy: personSchema.nullable(),
  deletedAt: z.iso.datetime(),
  /** When the clean-up may remove it for good. Follows the company's current policy. */
  expiresAt: z.iso.datetime(),
  /** Whole days, rounded up. 0 means that the next clean-up removes it. Until then it can still be restored. */
  daysLeft: z.number().int().min(0),
});

export const deletedTaskPageSchema = pageOf(deletedTaskSchema).extend({ retentionDays: trashRetentionSchema });

// ---------- Queries ----------

const taskFilterFields = {
  /** Part of the title, or a reference such as ATL-12. */
  search: z.string().trim().max(100).optional(),
  type: z.enum(TASK_TYPE_KEYS).optional(),
  priority: z.enum(TASK_PRIORITY_KEYS).optional(),
  projectId: idSchema.optional(),
  assigneeId: z.union([idSchema, z.literal(UNASSIGNED)]).optional(),
  /** Only tasks where the signed-in person is assignee, collaborator or reviewer. */
  mine: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  dueFrom: z.iso.date().optional(),
  dueTo: z.iso.date().optional(),
};

export const taskBoardQuerySchema = z.object({
  ...taskFilterFields,
  limit: z.coerce.number().int().min(1).max(BOARD_COLUMN_MAX).default(BOARD_COLUMN_LIMIT),
});

export const listTasksQuerySchema = z.object({
  ...pageQueryFields,
  ...taskFilterFields,
  status: z.enum(TASK_STATUS_KEYS).optional(),
  sortBy: z.enum(TASK_SORT_FIELDS).default("createdAt"),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
});

// ---------- Input ----------

const title = z.string().trim().min(3, "Enter at least 3 characters").max(200, "Use 200 characters or fewer");
const date = z.iso.date("Enter a date");
const hasFields = (input: object) => Object.keys(input).length > 0;
const atLeastOneField = { error: "Send at least one field to change" };

const taskFields = {
  title,
  description: z.string().trim().max(5000, "Use 5,000 characters or fewer"),
  type: z.enum(TASK_TYPE_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  status: z.enum(TASK_STATUS_KEYS),
  /** A task has a feature or a milestone of its own, not both: a feature already leads to a milestone. */
  featureId: idSchema.nullable(),
  milestoneId: idSchema.nullable(),
  assigneeId: idSchema.nullable(),
  /** Replaces the whole list. */
  collaboratorIds: z
    .array(idSchema)
    .max(50, "Choose 50 people or fewer")
    .transform((ids) => [...new Set(ids)]),
  reviewerId: idSchema.nullable(),
  startDate: date.nullable(),
  dueDate: date.nullable(),
  estimateMinutes: z
    .number()
    .int("Use whole minutes")
    .min(1, "Enter more than zero")
    .max(MAX_ESTIMATE_MINUTES, "Use 1,000 hours or fewer")
    .nullable(),
};

export const createTaskInputSchema = z
  .strictObject(taskFields)
  .partial()
  .extend({ projectId: idSchema, title });

/** A task cannot move to another project: its reference, people and milestone belong to this one. */
export const updateTaskInputSchema = z
  .strictObject({
    ...taskFields,
    /** Kept with the deadline history when the due date changes. */
    reason: z.string().trim().min(3, "Enter at least 3 characters").max(500, "Use 500 characters or fewer"),
  })
  .partial()
  .refine(hasFields, atLeastOneField);

const subtaskFields = { title: z.string().trim().min(1, "Enter a title").max(200, "Use 200 characters or fewer"), ownerId: idSchema.nullable(), status: z.enum(SUBTASK_STATUS_KEYS) };

export const createSubtaskInputSchema = z.strictObject({ title: subtaskFields.title, ownerId: subtaskFields.ownerId.optional() });
export const updateSubtaskInputSchema = z.strictObject(subtaskFields).partial().refine(hasFields, atLeastOneField);

export const addBlockerInputSchema = z.strictObject({ blockerId: idSchema });

export type TaskTypeKey = (typeof TASK_TYPE_KEYS)[number];
export type SubtaskStatusKey = (typeof SUBTASK_STATUS_KEYS)[number];
export type TaskSortField = (typeof TASK_SORT_FIELDS)[number];
export type Task = z.infer<typeof taskSchema>;
export type TaskPage = z.infer<typeof taskPageSchema>;
export type TaskBoard = z.infer<typeof taskBoardSchema>;
export type LinkedTask = z.infer<typeof linkedTaskSchema>;
export type AddBlockerInput = z.infer<typeof addBlockerInputSchema>;
export type Subtask = z.infer<typeof subtaskSchema>;
export type TaskDetails = z.infer<typeof taskDetailsSchema>;
export type DeletedTask = z.infer<typeof deletedTaskSchema>;
export type DeletedTaskPage = z.infer<typeof deletedTaskPageSchema>;
export type ListTasksQuery = z.output<typeof listTasksQuerySchema>;
export type TaskBoardQuery = z.output<typeof taskBoardQuerySchema>;
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskInputSchema>;
export type CreateSubtaskInput = z.infer<typeof createSubtaskInputSchema>;
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskInputSchema>;
