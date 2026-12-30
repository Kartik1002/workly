import {
  type CreateUserInput,
  ERROR_CODES,
  type ListUsersQuery,
  type RoleKey,
  roleSummarySchema,
  type UpdateUserInput,
  type User,
  type UserPage,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";
import { hashPassword } from "./password.service.js";
import { revokeUserSessions } from "./session.service.js";

const ADMIN: RoleKey = "ADMIN";

const USER_FIELDS = {
  id: true,
  name: true,
  email: true,
  jobTitle: true,
  deactivatedAt: true,
  role: { select: { id: true, key: true, name: true } },
} satisfies Prisma.UserSelect;

function toUser({ deactivatedAt, role, ...user }: Prisma.UserGetPayload<{ select: typeof USER_FIELDS }>): User {
  return { ...user, role: roleSummarySchema.parse(role), isActive: deactivatedAt === null };
}

/**
 * Nobody can hand out, or take control of, a role with more permissions than their own. Without this, a role
 * that may only manage people could make itself an administrator.
 */
async function assertRoleWithinReach(actor: Actor, roleId: string, db: Db): Promise<void> {
  const role = await db.role.findFirst({
    where: { id: roleId, organizationId: actor.organizationId },
    select: { permissions: { select: { permission: { select: { key: true } } } } },
  });
  if (!role) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "The request contains invalid data.", {
      details: [{ path: "roleId", message: "This role does not exist" }],
    });
  }
  const own: ReadonlySet<string> = actor.permissions;
  if (role.permissions.some((grant) => !own.has(grant.permission.key))) {
    throw new AppError(403, ERROR_CODES.FORBIDDEN, "This role has more permissions than your own.");
  }
}

export async function listUsers(actor: Actor, { search, page, pageSize }: ListUsersQuery): Promise<UserPage> {
  const where: Prisma.UserWhereInput = {
    organizationId: actor.organizationId,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      relationLoadStrategy: "join",
      where,
      select: USER_FIELDS,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  return { items: users.map(toUser), total, page, pageSize };
}

export async function createUser(actor: Actor, { password, ...input }: CreateUserInput): Promise<User> {
  await assertRoleWithinReach(actor, input.roleId, prisma);
  const passwordHash = await hashPassword(password);
  try {
    const user = await prisma.user.create({
      data: {
        ...input,
        passwordHash,
        organizationId: actor.organizationId,
        joinedAt: new Date(new Date().toISOString().slice(0, 10)),
        createdById: actor.userId,
        updatedById: actor.userId,
      },
      select: USER_FIELDS,
    });
    return toUser(user);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, ERROR_CODES.CONFLICT, "This email address is already in use.", { cause: error });
    }
    throw error;
  }
}

export async function updateUser(
  actor: Actor,
  userId: string,
  { isActive, password, ...changes }: UpdateUserInput,
): Promise<User> {
  // Hashing is slow on purpose, so it happens before the transaction takes its lock.
  const passwordHash = password === undefined ? undefined : await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    // Two administrators could otherwise remove each other at the same moment and leave none.
    await tx.$queryRaw`SELECT 1 FROM organizations WHERE id = ${actor.organizationId}::uuid FOR UPDATE`;

    const target = await tx.user.findFirst({
      where: { id: userId, organizationId: actor.organizationId },
      select: { roleId: true, deactivatedAt: true },
    });
    if (!target) throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");

    await assertRoleWithinReach(actor, target.roleId, tx);
    if (changes.roleId) await assertRoleWithinReach(actor, changes.roleId, tx);

    const deactivatedAt = isActive === undefined ? undefined : isActive ? null : (target.deactivatedAt ?? new Date());
    const user = await tx.user.update({
      where: { id: userId },
      data: {
        ...(changes.name === undefined ? {} : { name: changes.name }),
        ...(changes.jobTitle === undefined ? {} : { jobTitle: changes.jobTitle }),
        ...(changes.roleId === undefined ? {} : { roleId: changes.roleId }),
        ...(deactivatedAt === undefined ? {} : { deactivatedAt }),
        ...(passwordHash === undefined ? {} : { passwordHash }),
        updatedById: actor.userId,
      },
      select: USER_FIELDS,
    });

    const activeAdmins = await tx.user.count({
      where: { organizationId: actor.organizationId, deactivatedAt: null, role: { key: ADMIN } },
    });
    if (activeAdmins === 0) {
      throw new AppError(409, ERROR_CODES.CONFLICT, "The organisation needs at least one active administrator.");
    }

    if (user.deactivatedAt || passwordHash) await revokeUserSessions(userId, {}, tx);
    return toUser(user);
  });
}
