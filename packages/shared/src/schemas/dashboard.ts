// Answers and filters of both dashboards.

import { z } from "zod";

import { TASK_STATUS_KEYS } from "./access.js";
import { personSchema, progressSchema, projectActivitySchema } from "./projects.js";
import { namedItemSchema } from "./skills.js";
import { taskSchema } from "./tasks.js";
import { idSchema } from "./users.js";
import { PROJECT_STATUS_KEYS, TASK_PRIORITY_KEYS } from "./workload.js";

/** "Active projects" on the dashboard: work is going on, also when the date is in danger. */
export const RUNNING_PROJECT_STATUSES = ["ACTIVE", "AT_RISK"] as const satisfies readonly (typeof PROJECT_STATUS_KEYS)[number][];
export const UPCOMING_DEADLINE_DAYS = 14;

// ---------- Reports: for people with `report:view`, over the projects they can reach ----------

export const reportDashboardSchema = z.object({
  /** False when the numbers cover only the person's own projects, or one chosen project. */
  isCompanyWide: z.boolean(),
  summary: z.object({
    totalEmployees: z.number(),
    activeProjects: z.number(),
    totalTasks: z.number(),
    completedTasks: z.number(),
    inProgressTasks: z.number(),
    overdueTasks: z.number(),
  }),
  /** Every status, in workflow order, also when its count is 0. */
  tasksByStatus: z.array(z.object({ status: z.enum(TASK_STATUS_KEYS), count: z.number() })),
  /** Only open tasks: the priority of finished work no longer matters. */
  tasksByPriority: z.array(z.object({ priority: z.enum(TASK_PRIORITY_KEYS), count: z.number() })),
  /** Unfinished projects, nearest delivery first. */
  projects: z.object({
    total: z.number(),
    items: z.array(
      namedItemSchema.extend({
        key: z.string(),
        status: z.enum(PROJECT_STATUS_KEYS),
        manager: personSchema,
        progress: progressSchema,
        startDate: z.iso.date(),
        endDate: z.iso.date(),
      }),
    ),
  }),
  /** Busiest first. Null for people who may not see employee details. */
  team: z
    .object({
      total: z.number(),
      items: z.array(
        z.object({
          user: personSchema,
          department: z.string().nullable(),
          role: z.string(),
          /** As main assignee or collaborator, without cancelled tasks. */
          assignedTasks: z.number(),
          completedTasks: z.number(),
          /** What they still have to do, and how much of it is late. */
          openTasks: z.number(),
          overdueTasks: z.number(),
        }),
      ),
    })
    .nullable(),
  recentTasks: z.array(taskSchema),
  /** Due from today on. Overdue work is in the summary. */
  upcomingDeadlines: z.array(
    z.object({
      type: z.enum(["PROJECT", "TASK"]),
      id: z.uuid(),
      name: z.string(),
      project: namedItemSchema,
      owner: personSchema.nullable(),
      dueDate: z.iso.date(),
    }),
  ),
});

/** Dates choose tasks by the day they were created. */
export const reportDashboardQuerySchema = z
  .object({ projectId: idSchema.optional(), from: z.iso.date().optional(), to: z.iso.date().optional() })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], error: "The end must be on or after the start" });

// ---------- Personal: about the signed-in person only ----------

const taskGroupSchema = z.object({ total: z.number(), items: z.array(taskSchema) });

/** Tasks that the person is assigned to, helps with or reviews, like the page My Tasks. */
export const personalDashboardSchema = z.object({
  summary: z.object({ totalTasks: z.number(), completedTasks: z.number(), inProgressTasks: z.number() }),
  /** Open tasks. A task can be in more than one group. */
  overdue: taskGroupSchema,
  dueToday: taskGroupSchema,
  /** Due within the next days, without today. */
  upcoming: taskGroupSchema,
  /** Critical and high. */
  highPriority: taskGroupSchema,
  recentActivity: z.array(projectActivitySchema),
});

export const personalDashboardQuerySchema = z.object({ projectId: idSchema.optional() });

export type ReportDashboard = z.infer<typeof reportDashboardSchema>;
export type ReportDashboardQuery = z.output<typeof reportDashboardQuerySchema>;
export type PersonalDashboard = z.infer<typeof personalDashboardSchema>;
export type PersonalDashboardQuery = z.output<typeof personalDashboardQuerySchema>;
