import {
  byNewest,
  createId,
  daysAfter,
  findOrThrow,
  getDb,
  getLiveTasks,
  includesText,
  recordActivity,
  respond,
  type TaskRecord,
  toProjectRef,
  toTask,
  toUserSummary,
  TRASH_RETENTION_DAYS,
} from "@/mocks/db";
import type { Paginated } from "@/types/common";
import {
  type Activity,
  type CreateTaskInput,
  type DeletedTask,
  type Task,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskDetail,
  type TaskFilters,
  type TaskSortField,
  type UpdateTaskInput,
} from "@/types/task";

const DEFAULT_PAGE_SIZE = 10;

const comparators: Record<TaskSortField, (a: Task, b: Task) => number> = {
  title: (a, b) => a.title.localeCompare(b.title),
  project: (a, b) => a.project.name.localeCompare(b.project.name),
  priority: (a, b) => TASK_PRIORITIES.indexOf(a.priority) - TASK_PRIORITIES.indexOf(b.priority),
  status: (a, b) => TASK_STATUSES.indexOf(a.status) - TASK_STATUSES.indexOf(b.status),
  dueDate: (a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""),
  createdAt: (a, b) => a.createdAt.localeCompare(b.createdAt),
};

function getLiveTask(id: string): TaskRecord {
  return findOrThrow(getLiveTasks(), id, "Task");
}

export function listTasks(filters: TaskFilters = {}): Promise<Paginated<Task>> {
  const { page = 1, pageSize = DEFAULT_PAGE_SIZE, sortBy = "createdAt", sortDirection = "desc" } = filters;

  const assigneeId = filters.assigneeId === "me" ? getDb().currentUserId : filters.assigneeId;

  const matches = getLiveTasks()
    .filter((task) => !filters.status || task.status === filters.status)
    .filter((task) => !filters.priority || task.priority === filters.priority)
    .filter((task) => !filters.projectId || task.projectId === filters.projectId)
    .filter((task) => !assigneeId || task.assigneeIds.includes(assigneeId))
    .filter((task) => !filters.dueFrom || (task.dueDate !== null && task.dueDate >= filters.dueFrom))
    .filter((task) => !filters.dueTo || (task.dueDate !== null && task.dueDate <= filters.dueTo))
    .filter((task) => includesText(filters.search, task.title, task.key))
    .map(toTask)
    .sort((a, b) => {
      // Tasks without a due date stay last in both directions.
      if (sortBy === "dueDate" && (a.dueDate === null) !== (b.dueDate === null)) {
        return a.dueDate === null ? 1 : -1;
      }
      return comparators[sortBy](a, b) * (sortDirection === "asc" ? 1 : -1);
    });

  const start = (page - 1) * pageSize;
  return respond({ items: matches.slice(start, start + pageSize), total: matches.length, page, pageSize });
}

export function getActivity(taskIds: string[]): Activity[] {
  const db = getDb();
  return db.activity
    .filter((entry) => taskIds.includes(entry.taskId))
    .sort(byNewest)
    .map(({ taskId, actorId, ...entry }) => {
      const { id, key, title } = findOrThrow(db.tasks, taskId, "Task");
      return { ...entry, actor: toUserSummary(actorId), task: { id, key, title } };
    });
}

function toTaskDetail(record: TaskRecord): TaskDetail {
  const db = getDb();
  return {
    ...toTask(record),
    description: record.description,
    createdBy: toUserSummary(record.createdById),
    collaborators: record.collaboratorIds.map(toUserSummary),
    subtasks: record.subtasks,
    attachments: db.attachments
      .filter((attachment) => attachment.taskId === record.id)
      .map(({ id, fileName, sizeBytes, uploadedById, createdAt }) => ({
        id,
        fileName,
        sizeBytes,
        createdAt,
        uploadedBy: toUserSummary(uploadedById),
      })),
    comments: db.comments
      .filter((comment) => comment.taskId === record.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(({ id, body, authorId, createdAt }) => ({ id, body, createdAt, author: toUserSummary(authorId) })),
    activity: getActivity([record.id]),
  };
}

export async function getTask(id: string): Promise<TaskDetail> {
  return respond(toTaskDetail(getLiveTask(id)));
}

export async function createTask(input: CreateTaskInput): Promise<TaskDetail> {
  const db = getDb();
  const project = findOrThrow(db.projects, input.projectId, "Project");
  // Deleted tasks still count, so a key is never reused.
  const number = db.tasks.filter((task) => task.projectId === project.id).length + 1;
  const now = new Date().toISOString();
  const record: TaskRecord = {
    ...input,
    id: createId("t"),
    key: `${project.key}-${number}`,
    createdById: db.currentUserId,
    collaboratorIds: [],
    createdAt: now,
    completedAt: input.status === "COMPLETED" ? now : null,
    subtasks: [],
    deletion: null,
  };
  db.tasks.push(record);
  recordActivity(record.id, "CREATED");
  return respond(toTaskDetail(record));
}

export async function updateTask(id: string, input: UpdateTaskInput): Promise<TaskDetail> {
  const task = getLiveTask(id);

  if (input.status && input.status !== task.status) {
    task.completedAt = input.status === "COMPLETED" ? new Date().toISOString() : null;
    recordActivity(id, "STATUS_CHANGED", input.status);
  }
  if (input.priority && input.priority !== task.priority) {
    recordActivity(id, "PRIORITY_CHANGED", input.priority);
  }
  if (input.dueDate !== undefined && input.dueDate !== task.dueDate) {
    recordActivity(id, "DUE_DATE_CHANGED", input.dueDate);
  }
  if (input.assigneeIds || input.collaboratorIds) {
    recordActivity(id, "PEOPLE_CHANGED");
  }
  if (input.title !== undefined || input.description !== undefined) {
    recordActivity(id, "DETAILS_EDITED");
  }

  Object.assign(task, input);
  return respond(toTaskDetail(task));
}

export async function addSubtask(taskId: string, title: string): Promise<TaskDetail> {
  const task = getLiveTask(taskId);
  task.subtasks.push({ id: createId("sub"), title, isCompleted: false });
  recordActivity(taskId, "SUBTASK_ADDED", title);
  return respond(toTaskDetail(task));
}

export async function setSubtaskCompleted(taskId: string, subtaskId: string, isCompleted: boolean): Promise<TaskDetail> {
  const task = getLiveTask(taskId);
  const subtask = findOrThrow(task.subtasks, subtaskId, "Subtask");
  subtask.isCompleted = isCompleted;
  recordActivity(taskId, isCompleted ? "SUBTASK_COMPLETED" : "SUBTASK_REOPENED", subtask.title);
  return respond(toTaskDetail(task));
}

export async function addComment(taskId: string, body: string): Promise<TaskDetail> {
  const db = getDb();
  const task = getLiveTask(taskId);
  db.comments.push({
    id: createId("com"),
    taskId,
    authorId: db.currentUserId,
    body,
    createdAt: new Date().toISOString(),
  });
  recordActivity(taskId, "COMMENTED");
  return respond(toTaskDetail(task));
}

/** Prototype only: keeps the file's name and size. The file itself is not stored. */
export async function addAttachment(taskId: string, file: File): Promise<TaskDetail> {
  const db = getDb();
  const task = getLiveTask(taskId);
  db.attachments.push({
    id: createId("att"),
    taskId,
    fileName: file.name,
    sizeBytes: file.size,
    uploadedById: db.currentUserId,
    createdAt: new Date().toISOString(),
  });
  recordActivity(taskId, "ATTACHMENT_ADDED", file.name);
  return respond(toTaskDetail(task));
}

export async function removeAttachment(taskId: string, attachmentId: string): Promise<TaskDetail> {
  const db = getDb();
  const task = getLiveTask(taskId);
  const attachment = findOrThrow(db.attachments, attachmentId, "Attachment");
  db.attachments = db.attachments.filter((candidate) => candidate.id !== attachmentId);
  recordActivity(taskId, "ATTACHMENT_REMOVED", attachment.fileName);
  return respond(toTaskDetail(task));
}

// ---------- Trash ----------

export async function moveTaskToTrash(id: string): Promise<void> {
  const task = getLiveTask(id);
  const now = new Date().toISOString();
  task.deletion = { byId: getDb().currentUserId, at: now, expiresAt: daysAfter(now, TRASH_RETENTION_DAYS) };
  return respond(undefined);
}

export function listDeletedTasks(): Promise<DeletedTask[]> {
  const deleted = getDb()
    .tasks.flatMap(({ id, key, title, priority, projectId, deletion }) =>
      deletion
        ? [
            {
              id,
              key,
              title,
              priority,
              project: toProjectRef(projectId),
              deletedBy: toUserSummary(deletion.byId),
              deletedAt: deletion.at,
              expiresAt: deletion.expiresAt,
            },
          ]
        : [],
    )
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  return respond(deleted);
}

function getDeletedTask(id: string): TaskRecord {
  const task = findOrThrow(getDb().tasks, id, "Task");
  if (!task.deletion) throw new Error("This task is not in the trash.");
  return task;
}

export async function restoreTask(id: string): Promise<void> {
  getDeletedTask(id).deletion = null;
  recordActivity(id, "RESTORED");
  return respond(undefined);
}

export async function deleteTaskPermanently(id: string): Promise<void> {
  const db = getDb();
  getDeletedTask(id);
  db.tasks = db.tasks.filter((task) => task.id !== id);
  db.comments = db.comments.filter((comment) => comment.taskId !== id);
  db.attachments = db.attachments.filter((attachment) => attachment.taskId !== id);
  db.activity = db.activity.filter((entry) => entry.taskId !== id);
  return respond(undefined);
}
