import { z } from "zod";

import { TASK_STATUS_KEYS } from "./access.js";
import { avatarUrlSchema } from "./auth.js";
import { pageOf, pageQueryFields } from "./pagination.js";
import { namedItemSchema } from "./skills.js";
import { idSchema } from "./users.js";
import { PROJECT_ROLE_KEYS, PROJECT_STATUS_KEYS, TASK_PRIORITY_KEYS, taskRefSchema } from "./workload.js";

/** Shared by milestones and features. */
export const DELIVERY_STATUS_KEYS = ["PLANNED", "IN_PROGRESS", "COMPLETED"] as const;
export const DEADLINE_KINDS = ["DEADLINE", "FORECAST"] as const;
export const PROJECT_SORT_FIELDS = ["name", "status", "priority", "startDate", "endDate"] as const;
export const ACTIVITY_ACTIONS = [
  "CREATED",
  "DETAILS_EDITED",
  "STATUS_CHANGED",
  "PRIORITY_CHANGED",
  "DUE_DATE_CHANGED",
  "PEOPLE_CHANGED",
  "COMMENTED",
  "ATTACHMENT_ADDED",
  "ATTACHMENT_REMOVED",
  "SUBTASK_ADDED",
  "SUBTASK_COMPLETED",
  "SUBTASK_REOPENED",
  "DELETED",
  "RESTORED",
  "PURGED",
  "FORECAST_CHANGED",
  "MANAGER_CHANGED",
  "MEMBER_ADDED",
  "MEMBER_UPDATED",
  "MEMBER_REMOVED",
  "MILESTONE_ADDED",
  "MILESTONE_UPDATED",
  "MILESTONE_COMPLETED",
  "MILESTONE_REOPENED",
  "MILESTONE_DELETED",
  "FEATURE_ADDED",
  "FEATURE_UPDATED",
  "FEATURE_DELETED",
  "ARCHIVED",
  "UNARCHIVED",
] as const;

// ---------- Responses ----------

export const personSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  jobTitle: z.string(),
  avatarUrl: avatarUrlSchema,
});

export const progressSchema = z.object({
  completedTasks: z.number(),
  /** Every task except cancelled and deleted ones. */
  eligibleTasks: z.number(),
  /** Whole percentage, rounded down. Null when there is nothing to measure. */
  percent: z.number().nullable(),
});

export const projectSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  client: z.string(),
  description: z.string(),
  status: z.enum(PROJECT_STATUS_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  startDate: z.iso.date(),
  /** Agreed delivery date, after any revision. */
  endDate: z.iso.date(),
  /** Expected delivery date, or null while the team expects to meet `endDate`. */
  forecastDate: z.iso.date().nullable(),
  isArchived: z.boolean(),
  manager: personSchema,
  /** Current members, including the manager. */
  members: z.array(personSchema),
  progress: progressSchema,
});

export const projectDetailsSchema = projectSchema.extend({
  /** The first agreed delivery date. It never changes. */
  originalEndDate: z.iso.date(),
  archivedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const projectPageSchema = pageOf(projectSchema);

export const projectMemberSchema = z.object({
  user: personSchema,
  isActive: z.boolean(),
  isManager: z.boolean(),
  role: z.enum(PROJECT_ROLE_KEYS),
  joinedAt: z.iso.datetime(),
  /** Their part in this project. */
  responsibilities: z.object({
    /** Unfinished milestones they own. */
    milestones: z.array(namedItemSchema),
    /** Features that contain at least one of their tasks. */
    features: z.array(namedItemSchema),
    openTasks: z.number(),
    totalTasks: z.number(),
  }),
  /** Null for viewers who may not see employee details. */
  staffing: z
    .object({
      /** Planned share of working time in this project. Null when not configured. */
      allocationPercent: z.number().nullable(),
      skills: z.array(namedItemSchema),
      /** Across every project that the viewer can reach. */
      workload: z.object({
        openTasks: z.number(),
        overdueTasks: z.number(),
        allocationPercent: z.number().nullable(),
      }),
    })
    .nullable(),
});

export const milestoneSchema = namedItemSchema.extend({
  description: z.string().nullable(),
  status: z.enum(DELIVERY_STATUS_KEYS),
  owner: personSchema.nullable(),
  startDate: z.iso.date().nullable(),
  dueDate: z.iso.date(),
  originalDueDate: z.iso.date(),
  completedOn: z.iso.date().nullable(),
  featureCount: z.number(),
  /** Over its own tasks and those of its features. */
  progress: progressSchema,
});

export const featureSchema = namedItemSchema.extend({
  description: z.string().nullable(),
  status: z.enum(DELIVERY_STATUS_KEYS),
  milestone: namedItemSchema.nullable(),
  tasks: z.array(taskRefSchema.extend({ status: z.enum(TASK_STATUS_KEYS) })),
  progress: progressSchema,
});

export const projectTaskSchema = taskRefSchema.extend({
  status: z.enum(TASK_STATUS_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  dueDate: z.iso.date().nullable(),
  assignee: personSchema.nullable(),
  feature: namedItemSchema.nullable(),
});

export const projectTaskPageSchema = pageOf(projectTaskSchema);

export const DEADLINE_TARGETS = ["PROJECT", "MILESTONE", "TASK"] as const;
const deadlineTargetSchema = z.object({ type: z.enum(DEADLINE_TARGETS), id: z.uuid(), name: z.string() });

/** Unfinished work with a date, overdue items first. */
export const projectDeadlineSchema = deadlineTargetSchema.extend({
  dueDate: z.iso.date(),
  owner: personSchema.nullable(),
});

export const deadlineChangeSchema = z.object({
  id: z.uuid(),
  kind: z.enum(DEADLINE_KINDS),
  target: deadlineTargetSchema,
  /** Null for the first date. */
  previousDate: z.iso.date().nullable(),
  /** Null when the date was removed. */
  newDate: z.iso.date().nullable(),
  reason: z.string().nullable(),
  changedBy: personSchema,
  changedAt: z.iso.datetime(),
});

export const deadlineChangePageSchema = pageOf(deadlineChangeSchema);

export const projectActivitySchema = z.object({
  id: z.uuid(),
  action: z.enum(ACTIVITY_ACTIONS),
  /** New value or subject, such as AT_RISK or a person's name. */
  detail: z.string().nullable(),
  /** Null when the system acted. */
  actor: personSchema.nullable(),
  /** Null for events about the project itself. */
  task: taskRefSchema.nullable(),
  createdAt: z.iso.datetime(),
});

export const projectActivityPageSchema = pageOf(projectActivitySchema);

// ---------- Queries ----------

const searchField = z.string().trim().max(100).optional();

export const listProjectsQuerySchema = z.object({
  ...pageQueryFields,
  /** Part of the name, client or key. */
  search: searchField,
  status: z.enum(PROJECT_STATUS_KEYS).optional(),
  priority: z.enum(TASK_PRIORITY_KEYS).optional(),
  /** Archived projects are listed only when asked for, and then on their own. */
  archived: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  sortBy: z.enum(PROJECT_SORT_FIELDS).default("name"),
  sortDirection: z.enum(["asc", "desc"]).default("asc"),
});

export const listProjectTasksQuerySchema = z.object({
  ...pageQueryFields,
  /** Part of the title, or a reference such as ATL-12. */
  search: searchField,
  status: z.enum(TASK_STATUS_KEYS).optional(),
});

export const pageQuerySchema = z.object(pageQueryFields);

// ---------- Input ----------

const date = z.iso.date("Enter a date");
const description = z.string().trim().max(5000, "Use 5,000 characters or fewer");
const itemName = z.string().trim().min(2, "Enter at least 2 characters").max(160, "Use 160 characters or fewer");
/** Required by the API whenever an agreed or forecast date changes. */
const reason = z.string().trim().min(3, "Say why the date changes").max(500, "Use 500 characters or fewer");
const atLeastOneField = { error: "Send at least one field to change" };
const hasFields = (input: object) => Object.keys(input).length > 0;

const memberFields = {
  role: z.enum(PROJECT_ROLE_KEYS),
  allocationPercent: z.number().int("Use a whole number").min(1, "Use 1 to 100").max(100, "Use 1 to 100").nullable(),
};

export const addProjectMemberInputSchema = z.strictObject({
  userId: idSchema,
  role: memberFields.role.optional(),
  allocationPercent: memberFields.allocationPercent.optional(),
});

export const updateProjectMemberInputSchema = z.strictObject(memberFields).partial().refine(hasFields, atLeastOneField);

const projectFields = {
  name: itemName,
  client: z.string().trim().min(2, "Enter the client's name").max(160, "Use 160 characters or fewer"),
  description,
  status: z.enum(PROJECT_STATUS_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  managerId: idSchema,
  startDate: date,
  endDate: date,
  forecastDate: date.nullable(),
};

export const createProjectInputSchema = z
  .strictObject({
    ...projectFields,
    /** Prefix of task references. It cannot be changed later, because people quote those references. */
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,9}$/, "Use 2 to 10 letters or digits, starting with a letter"),
    description: description.optional(),
    status: projectFields.status.optional(),
    priority: projectFields.priority.optional(),
    forecastDate: projectFields.forecastDate.optional(),
    /** The manager is added automatically. */
    members: z.array(addProjectMemberInputSchema).max(100, "Add 100 people or fewer").optional(),
  })
  // YYYY-MM-DD values sort as text in the same order as the dates.
  .refine((input) => input.endDate >= input.startDate, {
    path: ["endDate"],
    error: "The delivery date must be on or after the start date",
  })
  .refine((input) => !input.forecastDate || input.forecastDate >= input.startDate, {
    path: ["forecastDate"],
    error: "The forecast must be on or after the start date",
  });

export const updateProjectInputSchema = z
  .strictObject({ ...projectFields, isArchived: z.boolean(), reason })
  .partial()
  .refine(hasFields, atLeastOneField);

const milestoneFields = {
  name: itemName,
  description: description.nullable(),
  status: z.enum(DELIVERY_STATUS_KEYS),
  ownerId: idSchema.nullable(),
  startDate: date.nullable(),
  dueDate: date,
  /** Only for a completed milestone. Defaults to today. */
  completedOn: date,
};

export const createMilestoneInputSchema = z.strictObject({
  ...milestoneFields,
  description: milestoneFields.description.optional(),
  status: milestoneFields.status.optional(),
  ownerId: milestoneFields.ownerId.optional(),
  startDate: milestoneFields.startDate.optional(),
  completedOn: milestoneFields.completedOn.optional(),
});

export const updateMilestoneInputSchema = z
  .strictObject({ ...milestoneFields, reason })
  .partial()
  .refine(hasFields, atLeastOneField);

const featureFields = {
  name: itemName,
  description: description.nullable(),
  status: z.enum(DELIVERY_STATUS_KEYS),
  milestoneId: idSchema.nullable(),
  /** Replaces the whole list. A task leaves the feature or milestone it was in before. */
  taskIds: z
    .array(idSchema)
    .max(500, "Choose 500 tasks or fewer")
    .transform((ids) => [...new Set(ids)]),
};

export const createFeatureInputSchema = z.strictObject({
  ...featureFields,
  description: featureFields.description.optional(),
  status: featureFields.status.optional(),
  milestoneId: featureFields.milestoneId.optional(),
  taskIds: featureFields.taskIds.optional(),
});

export const updateFeatureInputSchema = z.strictObject(featureFields).partial().refine(hasFields, atLeastOneField);

export type DeliveryStatusKey = (typeof DELIVERY_STATUS_KEYS)[number];
export type ActivityActionKey = (typeof ACTIVITY_ACTIONS)[number];
export type ProjectSortField = (typeof PROJECT_SORT_FIELDS)[number];
export type Person = z.infer<typeof personSchema>;
export type Progress = z.infer<typeof progressSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectDetails = z.infer<typeof projectDetailsSchema>;
export type ProjectPage = z.infer<typeof projectPageSchema>;
export type ProjectMember = z.infer<typeof projectMemberSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type ProjectTask = z.infer<typeof projectTaskSchema>;
export type ProjectTaskPage = z.infer<typeof projectTaskPageSchema>;
export type ProjectDeadline = z.infer<typeof projectDeadlineSchema>;
export type DeadlineChange = z.infer<typeof deadlineChangeSchema>;
export type DeadlineChangePage = z.infer<typeof deadlineChangePageSchema>;
export type ProjectActivity = z.infer<typeof projectActivitySchema>;
export type ProjectActivityPage = z.infer<typeof projectActivityPageSchema>;
export type ListProjectsQuery = z.output<typeof listProjectsQuerySchema>;
export type ListProjectTasksQuery = z.output<typeof listProjectTasksQuerySchema>;
export type PageQuery = z.output<typeof pageQuerySchema>;
export type CreateProjectInput = z.infer<typeof createProjectInputSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectInputSchema>;
export type AddProjectMemberInput = z.infer<typeof addProjectMemberInputSchema>;
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberInputSchema>;
export type CreateMilestoneInput = z.infer<typeof createMilestoneInputSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneInputSchema>;
export type CreateFeatureInput = z.infer<typeof createFeatureInputSchema>;
export type UpdateFeatureInput = z.infer<typeof updateFeatureInputSchema>;
