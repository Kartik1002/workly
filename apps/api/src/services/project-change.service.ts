import { ERROR_CODES, type Permission } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { ActivityAction } from "../generated/prisma/enums.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";
import { authorizeProject } from "./authorization.service.js";

/** Prisma allows 5 seconds by default, which is short when the API and the database are far apart. */
export const TRANSACTION_OPTIONS = { timeout: 15_000 };

export function conflict(message: string, path?: string, cause?: unknown): AppError {
  return new AppError(409, ERROR_CODES.CONFLICT, `${message}.`, {
    cause,
    ...(path ? { details: [{ path, message }] } : {}),
  });
}

/**
 * Every change to a project goes through here: one transaction, permission checked inside it, and archived projects
 * refused. Locking the project's row makes changes to the same project wait for each other, so checks such as "is
 * still a member" stay true until the change is saved.
 */
export function changeProject<Result>(
  actor: Actor,
  projectId: string,
  /** Undefined when the change itself checks something more precise, such as the rules for one task. */
  permission: Permission | undefined,
  change: (tx: Db, project: { key: string; managerId: string }) => Promise<Result>,
  { allowArchived = false } = {},
): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT 1 FROM projects
      WHERE id = ${projectId}::uuid AND organization_id = ${actor.organizationId}::uuid
      FOR UPDATE`;
    await authorizeProject(actor, projectId, permission, tx);
    const project = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { key: true, managerId: true, archivedAt: true },
    });
    if (project.archivedAt && !allowArchived) throw conflict("This project is archived. Restore it to make changes");
    return change(tx, project);
  }, TRANSACTION_OPTIONS);
}

/** Adds events about the project itself to its feed. */
export async function recordProjectActivity(
  tx: Db,
  actor: Actor,
  projectId: string,
  events: { action: ActivityAction; detail?: string | null }[],
): Promise<void> {
  await tx.activity.createMany({
    data: events.map(({ action, detail = null }) => ({ projectId, actorId: actor.userId, action, detail })),
  });
}
