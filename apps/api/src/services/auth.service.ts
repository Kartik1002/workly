import { type ChangePasswordInput, type CurrentUser, ERROR_CODES, type LoginInput, roleSummarySchema } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { AppError, invalidField } from "../utils/app-error.js";
import { avatarUrl } from "../utils/avatar-url.js";
import { toDateOnly } from "../utils/dates.js";
import { hashPassword, verifyPassword } from "./password.service.js";
import { createSession, deleteEndedSessions, revokeUserSessions } from "./session.service.js";

/** The same answer for an unknown email, a wrong password and a deactivated account. */
function invalidCredentials(): AppError {
  return new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, "The email or password is incorrect.");
}

export async function login(input: LoginInput, userAgent: string | undefined) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, passwordHash: true, deactivatedAt: true },
  });

  const isCorrect = await verifyPassword(user?.passwordHash, input.password);
  if (!user || !isCorrect || user.deactivatedAt) throw invalidCredentials();

  await deleteEndedSessions(user.id);
  return { userId: user.id, ...(await createSession(user.id, userAgent)) };
}

export async function getCurrentUser(actor: Actor): Promise<CurrentUser> {
  const { avatar, ...user } = await prisma.user.findUniqueOrThrow({
    relationLoadStrategy: "join",
    where: { id: actor.userId },
    select: {
      id: true,
      name: true,
      email: true,
      jobTitle: true,
      location: true,
      bio: true,
      joinedAt: true,
      department: { select: { name: true } },
      avatar: { select: { updatedAt: true } },
      organization: { select: { id: true, name: true } },
      role: { select: { id: true, key: true, name: true } },
    },
  });

  return {
    ...user,
    joinedAt: toDateOnly(user.joinedAt),
    avatarUrl: avatarUrl(user.id, avatar),
    department: user.department?.name ?? null,
    role: roleSummarySchema.parse(user.role),
    permissions: [...actor.permissions],
  };
}

/** Changes the password and signs out every other device, in case one of them is not the owner's. */
export async function changePassword(actor: Actor, input: ChangePasswordInput): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actor.userId },
    select: { passwordHash: true },
  });

  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    // 400, not 401: the session is valid, so the client must not treat this as being signed out.
    throw invalidField("currentPassword", "This is not your current password");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.userId }, data: { passwordHash, updatedById: actor.userId } });
    await revokeUserSessions(actor.userId, { exceptSessionId: actor.sessionId }, tx);
  });
}
