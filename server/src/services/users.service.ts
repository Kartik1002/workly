// Employees: list, details, adding and changing. Nobody can give a role above their own.

import {
  type CreateUserInput,
  ERROR_CODES,
  type ListUsersQuery,
  type RoleKey,
  roleSummarySchema,
  type UpdateUserInput,
  type User,
  type UserDetails,
  type UserPage,
} from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { AppError, invalidField } from "../utils/app-error.js";
import { avatarUrl } from "../utils/avatar-url.js";
import { toDateOnly, todayIn } from "../utils/dates.js";
import { escapeLike, isUniqueViolation } from "../utils/prisma-errors.js";
import { hashPassword } from "./password.service.js";
import { revokeUserSessions } from "./session.service.js";

const ADMIN: RoleKey = "ADMIN";
/** Prisma allows 5 seconds by default, which is short when the API and the database are far apart. */
const TRANSACTION_OPTIONS = { timeout: 15_000 };

const USER_FIELDS = {
  id: true,
  name: true,
  email: true,
  jobTitle: true,
  joinedAt: true,
  deactivatedAt: true,
  department: { select: { id: true, name: true } },
  role: { select: { id: true, key: true, name: true } },
  skills: { select: { skill: { select: { id: true, name: true } } }, orderBy: { skill: { name: "asc" } } },
  avatar: { select: { updatedAt: true } },
} satisfies Prisma.UserSelect;

const DETAIL_FIELDS = { ...USER_FIELDS, location: true, bio: true } satisfies Prisma.UserSelect;

function toUser({
  id,
  name,
  email,
  jobTitle,
  joinedAt,
  deactivatedAt,
  department,
  role,
  skills,
  avatar,
}: Prisma.UserGetPayload<{ select: typeof USER_FIELDS }>): User {
  return {
    id,
    name,
    email,
    jobTitle,
    department,
    role: roleSummarySchema.parse(role),
    skills: skills.map(({ skill }) => skill),
    joinedAt: toDateOnly(joinedAt),
    isActive: deactivatedAt === null,
    avatarUrl: avatarUrl(id, avatar),
  };
}

function toUserDetails(user: Prisma.UserGetPayload<{ select: typeof DETAIL_FIELDS }>): UserDetails {
  const { location, bio, deactivatedAt } = user;
  return { ...toUser(user), location, bio, deactivatedAt: deactivatedAt?.toISOString() ?? null };
}

export function userNotFound(): AppError {
  return new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
}

/**
 * Nobody can hand out, or take control of, a role with more permissions than their own. Without this, a role
 * that may only manage people could make itself an administrator.
 */
export async function assertRoleWithinReach(actor: Actor, roleId: string, db: Db): Promise<void> {
  const role = await db.role.findFirst({
    where: { id: roleId, organizationId: actor.organizationId },
    select: { permissions: { select: { permission: { select: { key: true } } } } },
  });
  if (!role) throw invalidField("roleId", "This role does not exist");

  const own: ReadonlySet<string> = actor.permissions;
  if (role.permissions.some((grant) => !own.has(grant.permission.key))) {
    throw new AppError(403, ERROR_CODES.FORBIDDEN, "This role has more permissions than your own.");
  }
}

/** Finds someone in the actor's company whose account the actor may change. */
export async function findManageableUser(actor: Actor, userId: string, db: Db) {
  const user = await db.user.findFirst({
    where: { id: userId, organizationId: actor.organizationId },
    select: { roleId: true, deactivatedAt: true },
  });
  if (!user) throw userNotFound();
  await assertRoleWithinReach(actor, user.roleId, db);
  return user;
}

/** Foreign keys already refuse another company's records. This check names the field that is wrong. */
export async function assertReferencesExist(
  actor: Actor,
  { departmentId, skillIds }: { departmentId?: string | null | undefined; skillIds?: string[] | undefined },
): Promise<void> {
  const { organizationId } = actor;
  if (departmentId && !(await prisma.department.count({ where: { id: departmentId, organizationId } }))) {
    throw invalidField("departmentId", "This department does not exist");
  }
  if (skillIds?.length) {
    const found = await prisma.skill.count({ where: { id: { in: skillIds }, organizationId } });
    if (found !== skillIds.length) throw invalidField("skillIds", "One of these skills no longer exists");
  }
}

export function emailInUse(cause?: unknown): AppError {
  return new AppError(409, ERROR_CODES.CONFLICT, "This email address is already in use.", {
    cause,
    details: [{ path: "email", message: "This email address is already in use" }],
  });
}

export async function listUsers(actor: Actor, query: ListUsersQuery): Promise<UserPage> {
  const { search, departmentId, role, permission, skillIds = [], status, sortBy, sortDirection, page, pageSize } = query;
  const text = search ? ({ contains: escapeLike(search), mode: "insensitive" } as const) : undefined;

  const where: Prisma.UserWhereInput = {
    organizationId: actor.organizationId,
    ...(text ? { OR: [{ name: text }, { email: text }] } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(role || permission
      ? {
          role: {
            ...(role ? { key: role } : {}),
            ...(permission ? { permissions: { some: { permission: { key: permission } } } } : {}),
          },
        }
      : {}),
    ...(status ? { deactivatedAt: status === "ACTIVE" ? null : { not: null } } : {}),
    AND: skillIds.map((skillId) => ({ skills: { some: { skillId } } })),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      relationLoadStrategy: "join",
      where,
      select: USER_FIELDS,
      // The ID settles ties. Without it, someone could appear on two pages or on none.
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  return { items: users.map(toUser), total, page, pageSize };
}

export async function getUser(actor: Actor, userId: string): Promise<UserDetails> {
  const user = await prisma.user.findFirst({
    relationLoadStrategy: "join",
    where: { id: userId, organizationId: actor.organizationId },
    select: DETAIL_FIELDS,
  });
  if (!user) throw userNotFound();
  return toUserDetails(user);
}

export async function createUser(actor: Actor, input: CreateUserInput): Promise<UserDetails> {
  const { password, skillIds = [], joinedAt, departmentId = null, ...fields } = input;
  await assertRoleWithinReach(actor, fields.roleId, prisma);
  await assertReferencesExist(actor, { departmentId, skillIds });
  const passwordHash = await hashPassword(password);
  const { organizationId } = actor;

  try {
    const id = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          ...fields,
          departmentId,
          passwordHash,
          organizationId,
          joinedAt: joinedAt ? new Date(joinedAt) : todayIn(actor.timeZone),
          createdById: actor.userId,
          updatedById: actor.userId,
        },
        select: { id: true },
      });
      await tx.userSkill.createMany({ data: skillIds.map((skillId) => ({ skillId, userId: user.id, organizationId })) });
      // An open invitation for them could no longer be accepted.
      await tx.invitation.deleteMany({ where: { organizationId, email: fields.email } });
      return user.id;
    }, TRANSACTION_OPTIONS);
    return await getUser(actor, id);
  } catch (error) {
    throw isUniqueViolation(error) ? emailInUse(error) : error;
  }
}

export async function updateUser(actor: Actor, userId: string, input: UpdateUserInput): Promise<UserDetails> {
  const { isActive, password, skillIds, joinedAt, ...changes } = input;
  const { organizationId } = actor;

  if (isActive === false && userId === actor.userId) {
    throw new AppError(409, ERROR_CODES.CONFLICT, "You cannot deactivate your own account.");
  }
  await assertReferencesExist(actor, { departmentId: changes.departmentId, skillIds });
  // Hashing is slow on purpose, so it happens before the transaction takes its lock.
  const passwordHash = password === undefined ? undefined : await hashPassword(password);

  try {
    await prisma.$transaction(async (tx) => {
      // Two administrators could otherwise remove each other at the same moment and leave none.
      await tx.$queryRaw`SELECT 1 FROM organizations WHERE id = ${organizationId}::uuid FOR UPDATE`;

      const target = await findManageableUser(actor, userId, tx);
      if (changes.roleId) await assertRoleWithinReach(actor, changes.roleId, tx);

      const data: Prisma.UserUncheckedUpdateInput = { updatedById: actor.userId };
      for (const key of ["name", "email", "jobTitle", "roleId", "departmentId"] as const) {
        const value = changes[key];
        if (value !== undefined) Object.assign(data, { [key]: value });
      }
      if (joinedAt !== undefined) data.joinedAt = new Date(joinedAt);
      if (passwordHash !== undefined) data.passwordHash = passwordHash;
      // Deactivating someone twice keeps the first date.
      if (isActive !== undefined) data.deactivatedAt = isActive ? null : (target.deactivatedAt ?? new Date());
      await tx.user.update({ where: { id: userId }, data, select: { id: true } });

      if (skillIds) {
        await tx.userSkill.deleteMany({ where: { userId, skillId: { notIn: skillIds } } });
        await tx.userSkill.createMany({
          data: skillIds.map((skillId) => ({ userId, skillId, organizationId })),
          skipDuplicates: true,
        });
      }

      if (changes.roleId || isActive === false) {
        const admins = await tx.user.count({ where: { organizationId, deactivatedAt: null, role: { key: ADMIN } } });
        if (admins === 0) {
          throw new AppError(409, ERROR_CODES.CONFLICT, "The organisation needs at least one active administrator.");
        }
      }

      if (isActive === false || passwordHash) await revokeUserSessions(userId, {}, tx);
      // A link that went to the old address, or was asked for before this change, must not work any more.
      if (isActive === false || passwordHash || changes.email) await tx.passwordReset.deleteMany({ where: { userId } });
      // An administrator sets a password to give an account back to its owner. Whoever else got in may have connected
      // their own Google or GitHub account, which would still open it.
      if (passwordHash) await tx.oAuthAccount.deleteMany({ where: { userId } });
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    throw isUniqueViolation(error) ? emailInUse(error) : error;
  }
  return getUser(actor, userId);
}
