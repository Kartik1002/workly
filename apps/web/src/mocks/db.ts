import type { CurrentUser } from "@workly/shared";

import { addDays, today } from "@/lib/dates";
import type { DateString, Timestamp } from "@/types/common";
import type { Notification, NotificationType } from "@/types/notification";
import type { ProjectStatus, SampleProject } from "@/types/project";
import type { ActivityAction, Subtask, Task, TaskPriority, TaskStatus } from "@/types/task";
import type { SampleUser, UserSummary } from "@/types/user";

import {
  ADMIN_ID,
  EMPLOYEE_ID,
  SEED_ATTACHMENTS,
  SEED_COMMENTS,
  SEED_DELETED,
  SEED_PROJECTS,
  SEED_SUBTASKS,
  SEED_TASKS,
  SEED_USERS,
} from "./seed";

/**
 * In-memory stand-in for the database. Records reference each other by ID, as tables will,
 * and services turn them into the nested shapes the UI consumes. A page reload resets it.
 */

export interface ProjectRecord {
  id: string;
  key: string;
  name: string;
  client: string;
  description: string;
  status: ProjectStatus;
  managerId: string;
  memberIds: string[];
  startDate: DateString;
  endDate: DateString;
}

export interface TaskRecord {
  id: string;
  key: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string;
  createdById: string;
  assigneeIds: string[];
  collaboratorIds: string[];
  dueDate: DateString | null;
  createdAt: Timestamp;
  completedAt: Timestamp | null;
  subtasks: Subtask[];
  deletion: { byId: string; at: Timestamp; expiresAt: Timestamp } | null;
}

export interface CommentRecord {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: Timestamp;
}

export interface AttachmentRecord {
  id: string;
  taskId: string;
  fileName: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: Timestamp;
}

export interface ActivityRecord {
  id: string;
  taskId: string;
  actorId: string;
  action: ActivityAction;
  detail: string | null;
  createdAt: Timestamp;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  type: NotificationType;
  message: string;
  actorId: string | null;
  taskId: string | null;
  isRead: boolean;
  createdAt: Timestamp;
}

export interface MockDb {
  currentUserId: string;
  users: SampleUser[];
  projects: ProjectRecord[];
  tasks: TaskRecord[];
  comments: CommentRecord[];
  attachments: AttachmentRecord[];
  activity: ActivityRecord[];
  notifications: NotificationRecord[];
}

export const TRASH_RETENTION_DAYS = 30;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

let nextId = 1;
export function createId(prefix: string): string {
  return `${prefix}-${nextId++}`;
}

function hoursAgo(hours: number): Timestamp {
  return new Date(Date.now() - hours * HOUR_MS).toISOString();
}

export function daysAfter(timestamp: Timestamp, days: number): Timestamp {
  return new Date(new Date(timestamp).getTime() + days * DAY_MS).toISOString();
}

function buildTasks(projects: ProjectRecord[]): TaskRecord[] {
  const counters = new Map<string, number>();

  return SEED_TASKS.map(([projectId, title, description, status, priority, assigneeIds, created, due]) => {
    const project = projects.find((candidate) => candidate.id === projectId);
    if (!project) throw new Error(`Sample task "${title}" has an unknown project.`);

    const number = (counters.get(projectId) ?? 0) + 1;
    counters.set(projectId, number);

    const deleted = SEED_DELETED.find(([deletedTitle]) => deletedTitle === title);
    const deletedAt = deleted ? hoursAgo(deleted[2] * 24) : null;

    return {
      id: `t-${project.key.toLowerCase()}-${number}`,
      key: `${project.key}-${number}`,
      title,
      description,
      status,
      priority,
      projectId,
      createdById: project.managerId,
      assigneeIds,
      collaboratorIds: project.memberIds.filter((id) => !assigneeIds.includes(id)).slice(0, 1),
      dueDate: due === null ? null : addDays(today(), due),
      createdAt: hoursAgo(-created * 24),
      completedAt: status === "COMPLETED" && due !== null ? hoursAgo((-due + 1) * 24) : null,
      subtasks: (SEED_SUBTASKS[title] ?? []).map(([subtaskTitle, isCompleted]) => ({
        id: createId("sub"),
        title: subtaskTitle,
        isCompleted,
      })),
      deletion:
        deleted && deletedAt
          ? { byId: deleted[1], at: deletedAt, expiresAt: daysAfter(deletedAt, TRASH_RETENTION_DAYS) }
          : null,
    };
  });
}

function createDb(): MockDb {
  const projects: ProjectRecord[] = SEED_PROJECTS.map(({ startOffset, endOffset, ...project }) => ({
    ...project,
    startDate: addDays(today(), startOffset),
    endDate: addDays(today(), endOffset),
  }));
  const tasks = buildTasks(projects);

  const taskByTitle = (title: string): TaskRecord => {
    const task = tasks.find((candidate) => candidate.title === title);
    if (!task) throw new Error(`Sample data refers to an unknown task "${title}".`);
    return task;
  };

  const comments: CommentRecord[] = SEED_COMMENTS.map(([title, authorId, body, hours]) => ({
    id: createId("com"),
    taskId: taskByTitle(title).id,
    authorId,
    body,
    createdAt: hoursAgo(hours),
  }));

  const attachments: AttachmentRecord[] = SEED_ATTACHMENTS.map(([title, fileName, sizeBytes, uploadedById, hours]) => ({
    id: createId("att"),
    taskId: taskByTitle(title).id,
    fileName,
    sizeBytes,
    uploadedById,
    createdAt: hoursAgo(hours),
  }));

  const statusHistory: ActivityRecord[] = tasks
    .filter((task) => task.status !== "BACKLOG" && task.assigneeIds.length > 0)
    .map((task, index) => ({
      id: createId("act"),
      taskId: task.id,
      actorId: task.assigneeIds[0] ?? task.createdById,
      action: "STATUS_CHANGED",
      detail: task.status,
      createdAt: task.completedAt ?? hoursAgo(4 + index * 5),
    }));

  const activity: ActivityRecord[] = [
    ...tasks.map(
      (task): ActivityRecord => ({
        id: createId("act"),
        taskId: task.id,
        actorId: task.createdById,
        action: "CREATED",
        detail: null,
        createdAt: task.createdAt,
      }),
    ),
    ...statusHistory,
    ...comments.map(
      (comment): ActivityRecord => ({
        id: createId("act"),
        taskId: comment.taskId,
        actorId: comment.authorId,
        action: "COMMENTED",
        detail: null,
        createdAt: comment.createdAt,
      }),
    ),
    ...attachments.map(
      (attachment): ActivityRecord => ({
        id: createId("act"),
        taskId: attachment.taskId,
        actorId: attachment.uploadedById,
        action: "ATTACHMENT_ADDED",
        detail: attachment.fileName,
        createdAt: attachment.createdAt,
      }),
    ),
  ];

  const notify = (
    recipientId: string,
    type: NotificationType,
    message: string,
    actorId: string | null,
    taskTitle: string,
    hours: number,
    isRead: boolean,
  ): NotificationRecord => ({
    id: createId("ntf"),
    recipientId,
    type,
    message,
    actorId,
    taskId: taskByTitle(taskTitle).id,
    isRead,
    createdAt: hoursAgo(hours),
  });

  const notifications: NotificationRecord[] = [
    notify(EMPLOYEE_ID, "DUE_SOON", "is due today", null, "Build account overview page", 1, false),
    notify(EMPLOYEE_ID, "COMMENTED", "commented on", "u-rohan", "Build account overview page", 3, false),
    notify(EMPLOYEE_ID, "MENTIONED", "mentioned you in", "u-priya", "Audit keyboard navigation", 7, false),
    notify(EMPLOYEE_ID, "ASSIGNED", "assigned you to", "u-rohan", "Fix duplicate transfer on double click", 28, true),
    notify(EMPLOYEE_ID, "COMMENTED", "commented on", "u-grace", "Booking calendar for mobile", 30, true),
    notify(EMPLOYEE_ID, "ASSIGNED", "assigned you to", "u-grace", "Cancel and reschedule flow", 160, true),
    notify(ADMIN_ID, "OVERDUE", "is overdue", null, "Map loads slowly with many shipments", 2, false),
    notify(ADMIN_ID, "MENTIONED", "mentioned you in", "u-rohan", "Map loads slowly with many shipments", 9, false),
    notify(ADMIN_ID, "STATUS_CHANGED", "moved to testing", "u-lukas", "Handle clinic time zones", 12, false),
    notify(ADMIN_ID, "OVERDUE", "is overdue", null, "Send SMS appointment reminders", 26, false),
    notify(ADMIN_ID, "STATUS_CHANGED", "moved to review", "u-diego", "Audit keyboard navigation", 33, true),
    notify(ADMIN_ID, "COMMENTED", "commented on", "u-grace", "Booking calendar for mobile", 52, true),
  ];

  return {
    currentUserId: ADMIN_ID,
    users: structuredClone(SEED_USERS),
    projects,
    tasks,
    comments,
    attachments,
    activity,
    notifications,
  };
}

let db: MockDb | undefined;

/** Shows the sample company to its own people. Anyone else, such as another company, gets an empty one. */
export function setMockUser(current: CurrentUser): void {
  const sample = getDb();
  const match = sample.users.find((user) => user.email === current.email);
  if (match) {
    sample.currentUserId = match.id;
    return;
  }
  const user: SampleUser = {
    id: current.id,
    name: current.name,
    email: current.email,
    jobTitle: current.jobTitle,
    department: current.department ?? "",
    role: current.role.key,
    skills: [],
    location: current.location ?? "",
    joinedAt: current.joinedAt,
    bio: current.bio ?? "",
  };
  db = { currentUserId: user.id, users: [user], projects: [], tasks: [], comments: [], attachments: [], activity: [], notifications: [] };
}

/** Created on first use, in the browser, so sample dates are never fixed at build time. */
export function getDb(): MockDb {
  db ??= createDb();
  return db;
}

const LATENCY_MS = 250;

/** Waits like a network call and returns a copy, so the UI can never change stored records directly. */
export async function respond<T>(value: T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  return structuredClone(value);
}

// ---------- Lookups and mapping ----------

export function findOrThrow<T extends { id: string }>(items: T[], id: string, label: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`${label} not found.`);
  return item;
}

export function toUserSummary(id: string): UserSummary {
  const { name, jobTitle } = findOrThrow(getDb().users, id, "User");
  return { id, name, jobTitle };
}

export function getLiveTasks(): TaskRecord[] {
  return getDb().tasks.filter((task) => task.deletion === null);
}

export function toProjectRef(id: string) {
  const { key, name } = findOrThrow(getDb().projects, id, "Project");
  return { id, key, name };
}

export function toTask(record: TaskRecord): Task {
  const db = getDb();
  return {
    id: record.id,
    key: record.key,
    title: record.title,
    status: record.status,
    priority: record.priority,
    project: toProjectRef(record.projectId),
    assignees: record.assigneeIds.map(toUserSummary),
    dueDate: record.dueDate,
    createdAt: record.createdAt,
    subtaskCount: record.subtasks.length,
    completedSubtaskCount: record.subtasks.filter((subtask) => subtask.isCompleted).length,
    commentCount: db.comments.filter((comment) => comment.taskId === record.id).length,
    attachmentCount: db.attachments.filter((attachment) => attachment.taskId === record.id).length,
  };
}

export function toProject(record: ProjectRecord): SampleProject {
  const tasks = getLiveTasks().filter((task) => task.projectId === record.id);
  const completed = tasks.filter((task) => task.status === "COMPLETED").length;
  const { managerId, memberIds, ...fields } = record;
  return {
    ...fields,
    manager: toUserSummary(managerId),
    members: memberIds.map(toUserSummary),
    taskCount: tasks.length,
    completedTaskCount: completed,
    progress: tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100),
  };
}

export function toNotification(record: NotificationRecord): Notification {
  const task = getLiveTasks().find((candidate) => candidate.id === record.taskId);
  return {
    id: record.id,
    type: record.type,
    message: record.message,
    actor: record.actorId ? toUserSummary(record.actorId) : null,
    task: task ? { id: task.id, key: task.key, title: task.title } : null,
    isRead: record.isRead,
    createdAt: record.createdAt,
  };
}

export function recordActivity(taskId: string, action: ActivityAction, detail: string | null = null): void {
  const db = getDb();
  db.activity.push({
    id: createId("act"),
    taskId,
    actorId: db.currentUserId,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
}

export function byNewest(a: { createdAt: Timestamp }, b: { createdAt: Timestamp }): number {
  return b.createdAt.localeCompare(a.createdAt);
}

export function includesText(search: string | undefined, ...values: string[]): boolean {
  const term = search?.trim().toLowerCase();
  return !term || values.some((value) => value.toLowerCase().includes(term));
}
