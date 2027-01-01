// Storing and reading notifications. What causes them is in task-notifications.service.ts and reminders.service.ts.

import type { ListNotificationsQuery, Notification, NotificationPage } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { NotificationType } from "../generated/prisma/enums.js";
import type { Actor } from "../types/actor.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { notFound } from "./authorization.service.js";
import { canEmail } from "./email.service.js";

export interface NewNotification {
  type: NotificationType;
  recipientIds: (string | null)[];
  title: string;
  description: string;
  projectId: string;
  taskId?: string;
  /** Left out for reminders. Nobody is told about what they did themselves. */
  actorId?: string;
  /** Names an event that a person should hear about once, however often it is found. */
  dedupeKey?: string;
}

/**
 * The only way notifications are added. Pass the transaction of the change that caused them, so neither is saved
 * without the other. People who are deactivated or cannot open the project get nothing. Returns how many were new.
 *
 * People who also want email get it from notification-emails.service.ts, which reads the saved rows after the commit. A slow
 * mail server therefore never holds up a change.
 */
export async function addNotifications(db: Db, notifications: NewNotification[]): Promise<number> {
  const rows = notifications.flatMap(({ recipientIds, ...notification }) =>
    [...new Set(recipientIds)].flatMap((recipientId) =>
      recipientId && recipientId !== notification.actorId ? [{ ...notification, recipientId }] : [],
    ),
  );
  if (rows.length === 0) return 0;

  const people = await db.user.findMany({
    where: { id: { in: [...new Set(rows.map((row) => row.recipientId))] }, deactivatedAt: null },
    select: {
      id: true,
      email: true,
      emailNotifications: true,
      memberships: {
        where: { leftAt: null, projectId: { in: [...new Set(rows.map((row) => row.projectId))] } },
        select: { projectId: true },
      },
      role: { select: { permissions: { where: { permission: { key: "project:read_all" } }, select: { permissionId: true } } } },
    },
  });
  const recipients = new Map(
    people.map(({ id, role, memberships, email, emailNotifications }) => [
      id,
      {
        readsAll: role.permissions.length > 0,
        projectIds: new Set(memberships.map((item) => item.projectId)),
        emailDue: emailNotifications && canEmail(email),
      },
    ]),
  );

  const { count } = await db.notification.createMany({
    data: rows.flatMap((row) => {
      const recipient = recipients.get(row.recipientId);
      const canOpen = recipient && (recipient.readsAll || recipient.projectIds.has(row.projectId));
      return canOpen ? [{ ...row, emailDue: recipient.emailDue }] : [];
    }),
    // The unique index on recipient and `dedupeKey` decides, so two servers cannot both add the same reminder.
    skipDuplicates: true,
  });
  return count;
}

// ---------- Reading: always limited to the signed-in person ----------

const FILTERS = {
  all: {},
  unread: { readAt: null },
  read: { readAt: { not: null } },
} satisfies Record<ListNotificationsQuery["filter"], Prisma.NotificationWhereInput>;

/** Newest first. */
export async function listNotifications(actor: Actor, { filter, page, pageSize }: ListNotificationsQuery): Promise<NotificationPage> {
  const where = { recipientId: actor.userId, ...FILTERS[filter] };
  const [rows, total] = await Promise.all([
    prisma.notification.findMany({
      relationLoadStrategy: "join",
      where,
      select: {
        id: true,
        type: true,
        title: true,
        description: true,
        readAt: true,
        createdAt: true,
        actor: { select: PERSON_FIELDS },
        project: {
          select: {
            id: true,
            key: true,
            name: true,
            deletedAt: true,
            members: { where: { userId: actor.userId, leftAt: null }, select: { userId: true } },
          },
        },
        task: { select: { id: true, number: true, title: true, deletedAt: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notification.count({ where }),
  ]);

  const items = rows.map(({ actor: sender, project, task, readAt, createdAt, ...notification }): Notification => {
    // The text says what happened then. The links follow what the person may open now.
    const isMember = actor.permissions.has("project:read_all") || project.members.length > 0;
    const canOpen = isMember && !project.deletedAt;
    return {
      ...notification,
      actor: sender && toPerson(actor, sender),
      project: canOpen ? { id: project.id, name: project.name } : null,
      task: canOpen && task && !task.deletedAt ? { id: task.id, key: `${project.key}-${task.number}`, title: task.title } : null,
      readAt: readAt?.toISOString() ?? null,
      createdAt: createdAt.toISOString(),
    };
  });
  return { items, total, page, pageSize };
}

export function countUnread(actor: Actor): Promise<number> {
  return prisma.notification.count({ where: { recipientId: actor.userId, readAt: null } });
}

/** Someone else's notification answers 404, like one that does not exist. */
export async function setNotificationRead(actor: Actor, id: string, isRead: boolean): Promise<void> {
  const own = { id, recipientId: actor.userId };
  if (!(await prisma.notification.count({ where: own }))) throw notFound("Notification");
  // Only a real change is saved, so reading it twice keeps the first time.
  await prisma.notification.updateMany({
    where: { ...own, readAt: isRead ? null : { not: null } },
    data: { readAt: isRead ? new Date() : null },
  });
}

export async function markAllNotificationsRead(actor: Actor): Promise<void> {
  await prisma.notification.updateMany({ where: { recipientId: actor.userId, readAt: null }, data: { readAt: new Date() } });
}
