// Tells open pages whether anything is new. Asked every few seconds, so it only reads a few numbers.

import type { Changes } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { reachableProjects } from "./authorization.service.js";

/** Only numbers about what the person can reach, so it reveals nothing about other projects. */
export async function getChanges(actor: Actor): Promise<Changes> {
  const [projects, notifications] = await Promise.all([
    // The count as well, for projects that were added, or that the person joined or left.
    prisma.project.aggregate({ where: reachableProjects(actor), _count: true, _sum: { revision: true } }),
    // `readAt` counts the read ones, so reading them in another tab is noticed too.
    prisma.notification.aggregate({ where: { recipientId: actor.userId }, _count: { _all: true, readAt: true } }),
  ]);
  return {
    projects: `${projects._count}-${projects._sum.revision ?? 0}`,
    notifications: `${notifications._count._all}-${notifications._count.readAt}`,
  };
}
