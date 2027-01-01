// Creates, finds and ends sessions. The database holds only a hash of each session's token.

import { isPermission, ROLE_KEYS, type RoleKey } from "@workly/shared";

import { SESSION_IDLE_MS, SESSION_LIFETIME_MS, SESSION_TOUCH_INTERVAL_MS } from "../config/session.js";
import { type Db, prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { createToken, hashToken } from "../utils/tokens.js";

const USER_AGENT_MAX_LENGTH = 300;

/** Returns the token for the cookie. Only its hash is stored. */
export async function createSession(
  userId: string,
  userAgent: string | undefined,
  db: Db = prisma,
): Promise<{ token: string; expiresAt: Date }> {
  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      userAgent: userAgent?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
      expiresAt,
    },
  });
  return { token, expiresAt };
}

function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

/**
 * Finds who a token belongs to, or null if the session is unknown, expired, idle for too long, or the account
 * is deactivated. The role is read each time, so changes apply to the next request.
 */
export async function findActor(token: string): Promise<Actor | null> {
  const now = Date.now();
  const session = await prisma.session.findFirst({
    relationLoadStrategy: "join",
    where: {
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date(now) },
      lastSeenAt: { gt: new Date(now - SESSION_IDLE_MS) },
      user: { deactivatedAt: null },
    },
    select: {
      id: true,
      lastSeenAt: true,
      user: {
        select: {
          id: true,
          organizationId: true,
          organization: { select: { timeZone: true, isDemo: true } },
          role: { select: { key: true, permissions: { select: { permission: { select: { key: true } } } } } },
        },
      },
    },
  });

  if (!session || !isRoleKey(session.user.role.key)) return null;

  if (now - session.lastSeenAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
    // updateMany does nothing if the session was revoked a moment ago. update would throw.
    await prisma.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    organizationId: session.user.organizationId,
    timeZone: session.user.organization.timeZone,
    isDemo: session.user.organization.isDemo,
    roleKey: session.user.role.key,
    permissions: new Set(session.user.role.permissions.map((grant) => grant.permission.key).filter(isPermission)),
  };
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** Signs a person out everywhere, optionally keeping the session they are using. */
export async function revokeUserSessions(
  userId: string,
  options: { exceptSessionId?: string } = {},
  db: Db = prisma,
): Promise<void> {
  await db.session.deleteMany({
    where: { userId, ...(options.exceptSessionId ? { id: { not: options.exceptSessionId } } : {}) },
  });
}

/** Removes sessions that can no longer be used. */
export async function deleteEndedSessions(userId: string): Promise<void> {
  const now = Date.now();
  await prisma.session.deleteMany({
    where: {
      userId,
      OR: [{ expiresAt: { lte: new Date(now) } }, { lastSeenAt: { lte: new Date(now - SESSION_IDLE_MS) } }],
    },
  });
}
