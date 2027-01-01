// What people hear about changes to a task. Call these in the transaction of the change, after it was saved.

import type { Db } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { formatDate } from "../utils/dates.js";
import { addNotifications, type NewNotification } from "./notifications.service.js";

async function describeTask(tx: Db, actor: Actor, taskId: string) {
  const [task, sender] = await Promise.all([
    tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        number: true,
        title: true,
        projectId: true,
        assigneeId: true,
        reviewerId: true,
        createdById: true,
        collaborators: { select: { userId: true } },
        project: { select: { key: true, managerId: true } },
      },
    }),
    tx.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { name: true } }),
  ]);
  return {
    name: sender.name,
    /** Everyone who works on the task. */
    team: [task.assigneeId, task.reviewerId, ...task.collaborators.map((person) => person.userId)],
    /** Those who wanted it done. */
    owners: [task.createdById, task.project.managerId],
    common: { projectId: task.projectId, taskId, actorId: actor.userId, description: `${task.project.key}-${task.number} ${task.title}` },
  };
}

export interface TaskChange {
  /** Only people who are new in that place. */
  assigneeId?: string | null;
  reviewerId?: string | null;
  collaboratorIds?: string[];
  /** Null when the due date was removed. Undefined when it did not change. */
  dueDate?: Date | null;
  outcome?: "COMPLETED" | "REOPENED";
}

export async function notifyTaskChange(tx: Db, actor: Actor, taskId: string, change: TaskChange): Promise<void> {
  const { assigneeId = null, reviewerId = null, collaboratorIds = [], dueDate, outcome } = change;
  const newPeople = [assigneeId, reviewerId, ...collaboratorIds];
  if (!newPeople.some(Boolean) && dueDate === undefined && !outcome) return;

  const { name, team, owners, common } = await describeTask(tx, actor, taskId);
  // Someone who has just been given the task does not need to hear what else changed in the same moment.
  const others = (ids: (string | null)[]) => ids.filter((id) => !newPeople.includes(id));
  const notifications: NewNotification[] = [
    { ...common, type: "ASSIGNED", recipientIds: [assigneeId], title: `${name} assigned you a task` },
    { ...common, type: "ASSIGNED", recipientIds: [reviewerId].filter((id) => id !== assigneeId), title: `${name} asked you to review a task` },
    { ...common, type: "COLLABORATOR_ADDED", recipientIds: collaboratorIds.filter((id) => id !== reviewerId), title: `${name} added you as a collaborator` },
  ];
  if (dueDate !== undefined) {
    const title = dueDate ? `${name} changed a due date to ${formatDate(dueDate)}` : `${name} removed a due date`;
    notifications.push({ ...common, type: "DEADLINE_CHANGED", recipientIds: others(team), title });
  }
  if (outcome) {
    const title = `${name} ${outcome === "COMPLETED" ? "completed" : "reopened"} a task`;
    notifications.push({ ...common, type: outcome, recipientIds: others([...team, ...owners]), title });
  }
  await addNotifications(tx, notifications);
}

/** For tasks whose last open blocker was just finished. */
export async function notifyCanContinue(tx: Db, actor: Actor, taskIds: string[]): Promise<void> {
  const tasks = await tx.task.findMany({
    where: { id: { in: taskIds } },
    select: {
      id: true,
      number: true,
      title: true,
      projectId: true,
      assigneeId: true,
      collaborators: { select: { userId: true } },
      project: { select: { key: true } },
    },
  });
  await addNotifications(
    tx,
    tasks.map(({ id, number, title, projectId, assigneeId, collaborators, project }) => ({
      type: "UNBLOCKED" as const,
      projectId,
      taskId: id,
      actorId: actor.userId,
      recipientIds: [assigneeId, ...collaborators.map((person) => person.userId)],
      title: "Nothing blocks your task any more",
      description: `${project.key}-${number} ${title}`,
    })),
  );
}

/** The comment itself is left out, because it can still be edited or deleted. */
export async function notifyMentioned(tx: Db, actor: Actor, taskId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  const { name, common } = await describeTask(tx, actor, taskId);
  await addNotifications(tx, [{ ...common, type: "MENTIONED", recipientIds: userIds, title: `${name} mentioned you in a comment` }]);
}
