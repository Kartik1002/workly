// Notifications, and how many days before a deadline people are reminded.

import { z } from "zod";

import { pageOf, pageQueryFields } from "./pagination.js";
import { personSchema } from "./projects.js";
import { namedItemSchema } from "./skills.js";
import { taskRefSchema } from "./workload.js";

export const NOTIFICATION_TYPES = [
  "ASSIGNED",
  "COLLABORATOR_ADDED",
  "DEADLINE_CHANGED",
  "MENTIONED",
  "COMPLETED",
  "REOPENED",
  "DUE_SOON",
  "OVERDUE",
  "MILESTONE_DUE",
  "UNBLOCKED",
  // Only in older sample data. Nothing sends these.
  "COMMENTED",
  "STATUS_CHANGED",
] as const;

export const NOTIFICATION_FILTERS = ["all", "unread", "read"] as const;

/** Tasks due today or tomorrow, and milestones due within a week. */
export const TASK_REMINDER_DAYS = 1;
export const MILESTONE_REMINDER_DAYS = 7;

/**
 * Answers whether anything is new, without sending what. Each text only means something compared with an earlier one:
 * if it differs, the lists it stands for have to be loaded again.
 */
export const changesSchema = z.object({ projects: z.string(), notifications: z.string() });
export type Changes = z.infer<typeof changesSchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  description: z.string(),
  /** Null for reminders, which nobody sent. */
  actor: personSchema.nullable(),
  /** What it leads to. Null once the recipient can no longer open it, for example after leaving the project. */
  project: namedItemSchema.nullable(),
  task: taskRefSchema.nullable(),
  /** Null means unread. */
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const notificationPageSchema = pageOf(notificationSchema);

export const unreadCountSchema = z.object({ count: z.number() });

export const listNotificationsQuerySchema = z.object({
  ...pageQueryFields,
  filter: z.enum(NOTIFICATION_FILTERS).default("all"),
});

export const updateNotificationInputSchema = z.strictObject({ isRead: z.boolean() });

export type NotificationTypeKey = (typeof NOTIFICATION_TYPES)[number];
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];
export type Notification = z.infer<typeof notificationSchema>;
export type NotificationPage = z.infer<typeof notificationPageSchema>;
export type UnreadCount = z.infer<typeof unreadCountSchema>;
export type ListNotificationsQuery = z.output<typeof listNotificationsQuerySchema>;
export type UpdateNotificationInput = z.infer<typeof updateNotificationInputSchema>;
