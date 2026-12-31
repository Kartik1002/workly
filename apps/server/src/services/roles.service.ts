// Roles of a company and the permissions they give.

import { ERROR_CODES, isPermission, type Permission, type Role, ROLE_KEYS, roleSummarySchema } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { AppError } from "../utils/app-error.js";

const ROLE_FIELDS = {
  id: true,
  key: true,
  name: true,
  description: true,
  permissions: { select: { permission: { select: { key: true } } } },
} satisfies Prisma.RoleSelect;

function toRole({ permissions, description, ...role }: Prisma.RoleGetPayload<{ select: typeof ROLE_FIELDS }>): Role {
  return {
    ...roleSummarySchema.parse(role),
    description,
    permissions: permissions.map((grant) => grant.permission.key).filter(isPermission),
  };
}

export async function listRoles(actor: Actor): Promise<Role[]> {
  const roles = await prisma.role.findMany({
    relationLoadStrategy: "join",
    where: { organizationId: actor.organizationId },
    select: ROLE_FIELDS,
  });
  return roles.map(toRole).sort((a, b) => ROLE_KEYS.indexOf(a.key) - ROLE_KEYS.indexOf(b.key));
}

export function updateRolePermissions(actor: Actor, roleId: string, permissions: Permission[]): Promise<Role> {
  return prisma.$transaction(async (tx) => {
    const role = await tx.role.findFirst({
      where: { id: roleId, organizationId: actor.organizationId },
      select: { key: true },
    });
    if (!role) throw new AppError(404, ERROR_CODES.NOT_FOUND, "Role not found.");
    if (role.key === "ADMIN") {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, "The Administrator role always has every permission.");
    }
    if (permissions.some((permission) => !actor.permissions.has(permission))) {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, "You can only grant permissions that you have.");
    }

    const granted = await tx.permission.findMany({ where: { key: { in: permissions } }, select: { id: true } });
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({ data: granted.map(({ id }) => ({ roleId, permissionId: id })) });
    return toRole(await tx.role.findUniqueOrThrow({ where: { id: roleId }, select: ROLE_FIELDS }));
  });
}
