// Workload, allocations, and the status and priority values.

import { z } from "zod";

import { TASK_STATUS_KEYS } from "./access.js";
import { avatarUrlSchema } from "./auth.js";
import { pageOf, pageQueryFields } from "./pagination.js";
import { namedItemSchema } from "./skills.js";

export const PROJECT_ROLE_KEYS = ["DEVELOPER", "TESTER", "DESIGNER", "CONTRIBUTOR"] as const;
export const PROJECT_STATUS_KEYS = ["PLANNING", "ACTIVE", "AT_RISK", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;
export const CLOSED_PROJECT_STATUSES = ["COMPLETED", "CANCELLED"] as const satisfies readonly (typeof PROJECT_STATUS_KEYS)[number][];
export const TASK_PRIORITY_KEYS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

/** Each status lists its first tasks and the full count, so one long list cannot slow down the page. */
export const TASKS_PER_STATUS = 10;
export const DUE_SOON_DAYS = 7;

const projectRefSchema = namedItemSchema.extend({ key: z.string() });
/** `key` is the reference people use, such as ATL-12. */
export const taskRefSchema = z.object({ id: z.uuid(), key: z.string(), title: z.string() });

export const assignedTaskSchema = taskRefSchema.extend({
  priority: z.enum(TASK_PRIORITY_KEYS),
  dueDate: z.iso.date().nullable(),
  project: projectRefSchema,
  /** False when the person is the main assignee. */
  isCollaborator: z.boolean(),
});

/** One person's commitments, counting only projects that the viewer can reach and that are not archived. */
export const userWorkSchema = z.object({
  workload: z.object({
    openTasks: z.number(),
    overdueTasks: z.number(),
    dueSoonTasks: z.number(),
    completedTasks: z.number(),
    /** Unfinished projects they are accountable for. */
    managedProjects: z.number(),
    /** Sum over unfinished projects, or null when none has a percentage. Above 100 means overbooked. */
    allocationPercent: z.number().nullable(),
  }),
  /** In workflow order, without empty statuses. */
  tasksByStatus: z.array(
    z.object({ status: z.enum(TASK_STATUS_KEYS), total: z.number(), tasks: z.array(assignedTaskSchema) }),
  ),
});

/** One person in one project. */
export const allocationSchema = z.object({
  user: z.object({ id: z.uuid(), name: z.string(), jobTitle: z.string(), avatarUrl: avatarUrlSchema }),
  project: projectRefSchema.extend({ status: z.enum(PROJECT_STATUS_KEYS) }),
  projectRole: z.enum(PROJECT_ROLE_KEYS),
  isManager: z.boolean(),
  /** Null when not configured. */
  allocationPercent: z.number().nullable(),
  /** Features that contain at least one of the person's tasks. */
  features: z.array(namedItemSchema),
  /** Without cancelled tasks. */
  taskCount: z.number(),
  openTaskCount: z.number(),
  /** The first few open tasks, nearest deadline first. */
  openTasks: z.array(taskRefSchema),
});

export const allocationPageSchema = pageOf(allocationSchema);

export const listAllocationsQuerySchema = z.object({
  ...pageQueryFields,
  /** Part of the person's or project's name. */
  search: z.string().trim().max(100).optional(),
});

export type TaskPriorityKey = (typeof TASK_PRIORITY_KEYS)[number];
export type AssignedTask = z.infer<typeof assignedTaskSchema>;
export type UserWork = z.infer<typeof userWorkSchema>;
export type Allocation = z.infer<typeof allocationSchema>;
export type AllocationPage = z.infer<typeof allocationPageSchema>;
export type ListAllocationsQuery = z.output<typeof listAllocationsQuerySchema>;
