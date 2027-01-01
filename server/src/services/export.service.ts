// CSV files of the lists. They use the same queries as the screens, so they show exactly what the person may see there.

import {
  ERROR_CODES,
  EXPORT_MAX_ROWS,
  type ListProjectsQuery,
  type ListTasksQuery,
  type ListUsersQuery,
  type TimeReportQuery,
} from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { formatKey } from "../utils/activity-text.js";
import { AppError } from "../utils/app-error.js";
import { type CsvValue, toCsv } from "../utils/csv.js";
import { dayOf, toDateOnly, todayIn } from "../utils/dates.js";
import { listProjects } from "./projects.service.js";
import { listTasks } from "./task-query.service.js";
import { findReportEntries } from "./time.service.js";
import { listUsers } from "./users.service.js";

export interface ExportFile {
  name: string;
  content: string;
}

/** One more than allowed would be refused, so nobody works with a list that silently lacks its end. */
const ALL_ROWS = { page: 1, pageSize: EXPORT_MAX_ROWS };

function toFile(actor: Actor, subject: string, total: number, header: string[], rows: CsvValue[][]): ExportFile {
  if (total > EXPORT_MAX_ROWS) {
    const limit = EXPORT_MAX_ROWS.toLocaleString("en");
    throw new AppError(400, ERROR_CODES.BAD_REQUEST, `This list has ${total.toLocaleString("en")} rows. Use the filters to get to ${limit} or fewer.`);
  }
  return { name: `workly-${subject}-${toDateOnly(todayIn(actor.timeZone))}.csv`, content: toCsv(header, rows) };
}

/** Hours with two decimals, because spreadsheets calculate with numbers and not with "1 h 30 min". */
const toHours = (minutes: number | null): number | null => (minutes === null ? null : Math.round((minutes / 60) * 100) / 100);

export async function exportTasks(actor: Actor, query: ListTasksQuery): Promise<ExportFile> {
  const { items, total } = await listTasks(actor, { ...query, ...ALL_ROWS });
  const ids = items.map((task) => task.id);
  const [estimates, logged] = await Promise.all([
    prisma.task.findMany({ where: { id: { in: ids }, estimateMinutes: { not: null } }, select: { id: true, estimateMinutes: true } }),
    prisma.timeEntry.groupBy({ by: ["taskId"], where: { taskId: { in: ids } }, _sum: { minutes: true } }),
  ]);
  const estimateOf = new Map(estimates.map((task) => [task.id, task.estimateMinutes]));
  const loggedOn = new Map(logged.map((group) => [group.taskId, group._sum.minutes]));
  return toFile(
    actor,
    "tasks",
    total,
    ["Key", "Title", "Project", "Type", "Status", "Priority", "Assignee", "Collaborators", "Reviewer", "Due date", "Created", "Subtasks", "Subtasks completed", "Open blockers", "Estimate (hours)", "Logged (hours)"],
    items.map((task) => [
      task.key,
      task.title,
      task.project.name,
      formatKey(task.type),
      formatKey(task.status),
      formatKey(task.priority),
      task.assignee?.name ?? null,
      task.collaborators.map((person) => person.name).join("; "),
      task.reviewer?.name ?? null,
      task.dueDate,
      dayOf(actor.timeZone, new Date(task.createdAt)),
      task.subtaskCount,
      task.completedSubtaskCount,
      task.openBlockerCount,
      toHours(estimateOf.get(task.id) ?? null),
      toHours(loggedOn.get(task.id) ?? 0),
    ]),
  );
}

export async function exportProjects(actor: Actor, query: ListProjectsQuery): Promise<ExportFile> {
  const { items, total } = await listProjects(actor, { ...query, ...ALL_ROWS });
  return toFile(
    actor,
    "projects",
    total,
    ["Key", "Name", "Client", "Status", "Priority", "Manager", "Team size", "Start", "Delivery", "Forecast", "Tasks", "Tasks completed", "Progress (%)"],
    items.map((project) => [
      project.key,
      project.name,
      project.client,
      formatKey(project.status),
      formatKey(project.priority),
      project.manager.name,
      project.members.length,
      project.startDate,
      project.endDate,
      project.forecastDate,
      project.progress.eligibleTasks,
      project.progress.completedTasks,
      project.progress.percent,
    ]),
  );
}

export async function exportPeople(actor: Actor, query: ListUsersQuery): Promise<ExportFile> {
  const { items, total } = await listUsers(actor, { ...query, ...ALL_ROWS });
  return toFile(
    actor,
    "people",
    total,
    ["Name", "Email", "Job title", "Department", "Role", "Skills", "Joined", "Status"],
    items.map((user) => [
      user.name,
      user.email,
      user.jobTitle,
      user.department?.name ?? null,
      user.role.name,
      user.skills.map((skill) => skill.name).join("; "),
      user.joinedAt,
      user.isActive ? "Active" : "Deactivated",
    ]),
  );
}

/** One row per entry, for example for invoices. */
export async function exportTime(actor: Actor, query: TimeReportQuery): Promise<ExportFile> {
  const { entries, total } = await findReportEntries(actor, query, EXPORT_MAX_ROWS);
  return toFile(
    actor,
    "time",
    total,
    ["Day", "Person", "Project", "Task", "Title", "Hours", "Note"],
    entries.map(({ workedOn, user, task, minutes, note }) => [
      toDateOnly(workedOn),
      user.name,
      task.project.name,
      `${task.project.key}-${task.number}`,
      task.title,
      toHours(minutes),
      note,
    ]),
  );
}
