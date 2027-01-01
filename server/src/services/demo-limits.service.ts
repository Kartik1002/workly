// Lets visitors of a shared demo company try deletion without emptying it: a few tasks and comments a day.

import { ERROR_CODES } from "@workly/shared";

import type { Db } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";

export const DEMO_DELETIONS_PER_DAY = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

const NAMES = { DELETED: "tasks", COMMENT_DELETED: "comments" } as const;

/**
 * Call it in the transaction that deletes, before the activity is recorded. It counts for the whole company, because
 * every visitor can sign in to all of its accounts. Restoring a task does not give a deletion back.
 */
export async function assertDemoDeletionAllowed(tx: Db, actor: Actor, action: keyof typeof NAMES): Promise<void> {
  if (!actor.isDemo) return;
  // Deletions in two projects at the same moment must not both see the last free place.
  await tx.$queryRaw`SELECT 1 FROM organizations WHERE id = ${actor.organizationId}::uuid FOR NO KEY UPDATE`;
  const deleted = await tx.activity.count({
    where: { action, createdAt: { gt: new Date(Date.now() - DAY_MS) }, project: { organizationId: actor.organizationId } },
  });
  if (deleted < DEMO_DELETIONS_PER_DAY) return;
  throw new AppError(
    403,
    ERROR_CODES.FORBIDDEN,
    `Only ${DEMO_DELETIONS_PER_DAY} ${NAMES[action]} a day can be deleted in the shared demo. Register your own company to delete more.`,
  );
}
