// Every change inside a project goes through changeProject: one transaction, a lock, the access check and the activity
// log.

import { ERROR_CODES, type Permission } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { ActivityAction } from "../generated/prisma/enums.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";
import { authorizeProject } from "./authorization.service.js";
import { deliverNotificationEmailsSoon } from "./notification-emails.service.js";

/** Prisma allows 5 seconds by default, which is short when the API and the database are far apart. */
export const TRANSACTION_OPTIONS = { timeout: 15_000 };

export function conflict(message: string, path?: string, cause?: unknown): AppError {
  return new AppError(409, ERROR_CODES.CONFLICT, `${message}.`, {
    cause,
    ...(path ? { details: [{ path, message }] } : {}),
  });
}

/**
 * Makes other changes to the project wait until this transaction ends, and marks the project as changed for open pages
 * (changes.service.ts). In SQL, because Prisma would also set `updatedAt`.
 */
export async function lockProject(tx: Db, projectId: string, organizationId: string): Promise<void> {
  await tx.$executeRaw`
    UPDATE projects SET revision = revision + 1
    WHERE id = ${projectId}::uuid AND organization_id = ${organizationId}::uuid`;
}

/**
 * Every change to a project goes through here: one transaction, permission checked inside it, and archived projects
 * refused. Locking the project's row makes changes to the same project wait for each other, so checks such as "is
 * still a member" stay true until the change is saved.
 */
export async function changeProject<Result>(
  actor: Actor,
  projectId: string,
  /** Undefined when the change itself checks something more precise, such as the rules for one task. */
  permission: Permission | undefined,
  change: (tx: Db, project: { key: string; managerId: string }) => Promise<Result>,
  { allowArchived = false } = {},
): Promise<Result> {
  const result = await prisma.$transaction(async (tx) => {
    await lockProject(tx, projectId, actor.organizationId);
    await authorizeProject(actor, projectId, permission, tx);
    const project = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { key: true, managerId: true, archivedAt: true },
    });
    if (project.archivedAt && !allowArchived) throw conflict("This project is archived. Restore it to make changes");
    return change(tx, project);
  }, TRANSACTION_OPTIONS);
  // Only now: before the commit, other connections cannot see the new notifications.
  deliverNotificationEmailsSoon();
  return result;
}

export interface ActivityEvent {
  action: ActivityAction;
  /** New value or subject. */
  detail?: string | null;
  /** The value that `detail` replaces. */
  previous?: string | null;
}

/**
 * The only way events are added: by the operation that caused them, in its transaction. No endpoint accepts an event.
 * Without a task, they are about the project itself.
 */
export async function recordActivity(
  tx: Db,
  /** Null when the system acts. */
  actor: Pick<Actor, "userId"> | null,
  subject: { projectId: string; taskId?: string },
  events: ActivityEvent[],
): Promise<void> {
  const now = Date.now();
  await tx.activity.createMany({
    data: events.map(({ action, detail = null, previous = null }, index) => ({
      ...subject,
      actorId: actor?.userId ?? null,
      action,
      detail,
      previous,
      // A millisecond apart, so that events of one change are always listed in the order they are given here.
      createdAt: new Date(now + index),
    })),
  });
}
