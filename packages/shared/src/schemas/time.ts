// Time tracking: entries on a task, and the report that compares them with the estimates.

import { z } from "zod";

import { pageOf, pageQueryFields } from "./pagination.js";
import { personSchema } from "./projects.js";
import { namedItemSchema } from "./skills.js";
import { idSchema } from "./users.js";
import { taskRefSchema } from "./workload.js";

/** One entry is about one day. */
export const MAX_ENTRY_MINUTES = 24 * 60;

export const timeEntrySchema = z.object({
  id: z.uuid(),
  user: personSchema,
  minutes: z.number(),
  workedOn: z.iso.date(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
  canDelete: z.boolean(),
});
export const timeEntryPageSchema = pageOf(timeEntrySchema);

export const logTimeInputSchema = z.strictObject({
  minutes: z.number().int("Use whole minutes").min(1, "Enter more than zero").max(MAX_ENTRY_MINUTES, "Use 24 hours or fewer"),
  workedOn: z.iso.date("Enter a date"),
  note: z.string().trim().max(500, "Use 500 characters or fewer").optional(),
});

// ---------- Report ----------

const reportFilterFields = { projectId: idSchema.optional(), userId: idSchema.optional(), from: z.iso.date().optional(), to: z.iso.date().optional() };
const isInOrder = ({ from, to }: { from?: string | undefined; to?: string | undefined }) => !from || !to || from <= to;
const inOrder = { path: ["to"], error: "The end must be on or after the start" };

/** Dates choose entries by the day of the work. */
export const timeReportQuerySchema = z.object(reportFilterFields).refine(isInOrder, inOrder);
export const timeByTaskQuerySchema = z.object({ ...reportFilterFields, ...pageQueryFields }).refine(isInOrder, inOrder);

/** People and projects with the most time. Longer lists are cut, and the totals still count everything. */
export const timeReportSchema = z.object({
  /** True for people without `report:view`: the numbers are only about themselves. */
  isPersonal: z.boolean(),
  totalMinutes: z.number(),
  people: z.object({ total: z.number(), items: z.array(z.object({ user: personSchema, minutes: z.number() })) }),
  projects: z.object({ total: z.number(), items: z.array(z.object({ project: namedItemSchema, minutes: z.number() })) }),
});

export const timeByTaskSchema = z.object({
  task: taskRefSchema,
  project: namedItemSchema,
  /** Inside the chosen filters. */
  minutes: z.number(),
  /** Everything ever logged on the task, by everyone. This is what the estimate is compared with. */
  totalMinutes: z.number(),
  estimateMinutes: z.number().nullable(),
});
export const timeByTaskPageSchema = pageOf(timeByTaskSchema);

/** Minutes as people write them: "1 h 30 min". */
export function formatEffort(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} h`, (rest > 0 || hours === 0) && `${rest} min`].filter(Boolean).join(" ");
}

export type TimeEntry = z.infer<typeof timeEntrySchema>;
export type TimeEntryPage = z.infer<typeof timeEntryPageSchema>;
export type LogTimeInput = z.infer<typeof logTimeInputSchema>;
export type TimeReport = z.infer<typeof timeReportSchema>;
export type TimeReportQuery = z.output<typeof timeReportQuerySchema>;
export type TimeByTask = z.infer<typeof timeByTaskSchema>;
export type TimeByTaskPage = z.infer<typeof timeByTaskPageSchema>;
export type TimeByTaskQuery = z.output<typeof timeByTaskQuerySchema>;
