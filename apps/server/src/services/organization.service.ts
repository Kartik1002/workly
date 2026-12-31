// Creates a company with its roles, and keeps the permission table up to date.

import { DEFAULT_ROLES, type Permission, PERMISSION_KEYS, PERMISSIONS, ROLE_KEYS, ROLE_NAMES, type RoleKey } from "@workly/shared";

import type { Db } from "../database/prisma.js";

/**
 * Makes the permission table match the list in packages/shared, and gives every administrator role all of
 * them. Run it after a release that adds permissions.
 */
export async function syncPermissions(tx: Db): Promise<void> {
  await tx.permission.deleteMany({ where: { key: { notIn: PERMISSION_KEYS } } });
  await tx.permission.createMany({
    data: PERMISSION_KEYS.map((key) => ({ key, description: PERMISSIONS[key] })),
    skipDuplicates: true,
  });

  const permissions = await tx.permission.findMany({ select: { id: true } });
  const adminRoles = await tx.role.findMany({ where: { key: "ADMIN" }, select: { id: true } });
  await tx.rolePermission.createMany({
    data: adminRoles.flatMap((role) => permissions.map((item) => ({ roleId: role.id, permissionId: item.id }))),
    skipDuplicates: true,
  });
}

/** Creates a company with its own copy of the default roles. Returns the role IDs by key. */
export async function createOrganization(tx: Db, name: string) {
  await syncPermissions(tx);
  const organization = await tx.organization.create({ data: { name } });
  const roles = await tx.role.createManyAndReturn({
    data: ROLE_KEYS.map((key) => ({
      organizationId: organization.id,
      key,
      name: ROLE_NAMES[key],
      description: DEFAULT_ROLES[key].description,
    })),
  });

  const permissionIds = new Map((await tx.permission.findMany()).map((item) => [item.key, item.id]));
  const idOf = (key: Permission): string => {
    const id = permissionIds.get(key);
    if (!id) throw new Error(`Permission ${key} is missing from the database.`);
    return id;
  };
  const roleIds = Object.fromEntries(roles.map((role) => [role.key, role.id])) as Record<RoleKey, string>;
  await tx.rolePermission.createMany({
    data: ROLE_KEYS.flatMap((role) =>
      DEFAULT_ROLES[role].permissions.map((key) => ({ roleId: roleIds[role], permissionId: idOf(key) })),
    ),
  });

  return { organizationId: organization.id, roleIds };
}
