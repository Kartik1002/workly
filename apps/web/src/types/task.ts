import type { DateString, SortDirection, Timestamp } from "./common";
import type { ProjectRef } from "./project";
import type { UserSummary } from "./user";

/** In workflow order, which is also the Kanban column order. */
export const TASK_STATUSES = ["BACKLOG", "ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "TESTING", "COMPLETED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** From most to least important. */
export const TASK_PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Task {
  id: string;
  /** Human-readable reference such as ATL-12. */
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  project: ProjectRef;
  assignees: UserSummary[];
  dueDate: DateString | null;
  createdAt: Timestamp;
  subtaskCount: number;
  completedSubtaskCount: number;
  commentCount: number;
  attachmentCount: number;
}

export interface Subtask {
  id: string;
  title: string;
  isCompleted: boolean;
}

export interface Attachment {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedBy: UserSummary;
  createdAt: Timestamp;
}

export interface TaskComment {
  id: string;
  author: UserSummary;
  body: string;
  createdAt: Timestamp;
}

export type ActivityAction =
  | "CREATED"
  | "STATUS_CHANGED"
  | "PRIORITY_CHANGED"
  | "DUE_DATE_CHANGED"
  | "PEOPLE_CHANGED"
  | "DETAILS_EDITED"
  | "COMMENTED"
  | "ATTACHMENT_ADDED"
  | "ATTACHMENT_REMOVED"
  | "SUBTASK_ADDED"
  | "SUBTASK_COMPLETED"
  | "SUBTASK_REOPENED"
  | "RESTORED";

export interface Activity {
  id: string;
  action: ActivityAction;
  /** New value or subject, for example "IN_REVIEW" or a file name. */
  detail: string | null;
  actor: UserSummary;
  task: { id: string; key: string; title: string };
  createdAt: Timestamp;
}

export interface TaskDetail extends Task {
  description: string;
  createdBy: UserSummary;
  collaborators: UserSummary[];
  subtasks: Subtask[];
  attachments: Attachment[];
  comments: TaskComment[];
  activity: Activity[];
}

export type TaskSortField = "title" | "project" | "priority" | "status" | "dueDate" | "createdAt";

export interface TaskFilters {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: string;
  /** A user ID, or "me" for the signed-in person. */
  assigneeId?: string;
  dueFrom?: DateString;
  dueTo?: DateString;
  sortBy?: TaskSortField;
  sortDirection?: SortDirection;
  page?: number;
  pageSize?: number;
}

export interface CreateTaskInput {
  title: string;
  description: string;
  projectId: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeIds: string[];
  dueDate: DateString | null;
}

export type UpdateTaskInput = Partial<Omit<CreateTaskInput, "projectId">> & { collaboratorIds?: string[] };

export interface DeletedTask {
  id: string;
  key: string;
  title: string;
  priority: TaskPriority;
  project: ProjectRef;
  deletedBy: UserSummary;
  deletedAt: Timestamp;
  /** After this moment the task can no longer be restored. */
  expiresAt: Timestamp;
}
