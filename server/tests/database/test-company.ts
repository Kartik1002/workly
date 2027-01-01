// Creates a temporary company for a test, and removes it afterwards.

import { randomUUID } from "node:crypto";

import type { RoleKey } from "@workly/shared";
import request from "supertest";
import { expect } from "vitest";

import { createApp } from "../../src/app.js";
import { SESSION_COOKIE_NAME } from "../../src/config/session.js";
import { prisma } from "../../src/database/prisma.js";
import { createOrganization, syncPermissions } from "../../src/services/organization.service.js";
import { hashPassword } from "../../src/services/password.service.js";
import { findActor } from "../../src/services/session.service.js";

export const app = createApp();
export const PASSWORD = "correct horse battery";

/** A company saved in the database, because requests use their own connections. Delete it with `remove`. */
export async function createTestCompany() {
  const suffix = randomUUID().slice(0, 8);
  const passwordHash = await hashPassword(PASSWORD);
  const { organizationId, roleIds } = await prisma.$transaction(
    async (tx) => {
      await syncPermissions(tx);
      return createOrganization(tx, `Test ${suffix}`);
    },
    { maxWait: 15_000, timeout: 25_000 },
  );

  async function addUser(role: RoleKey, name: string = role.toLowerCase()) {
    const email = `${name}-${suffix}@test.example`;
    const { id } = await prisma.user.create({
      data: { organizationId, roleId: roleIds[role], email, name, jobTitle: "Test", passwordHash, joinedAt: new Date("2026-01-01") },
    });
    return { id, email };
  }

  async function addProject(key: string, managerId: string, memberIds: string[]) {
    const audit = { createdById: managerId, updatedById: managerId };
    const project = await prisma.project.create({
      data: {
        organizationId,
        key,
        name: key,
        client: "Test",
        description: "",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-12-31"),
        managerId,
        ...audit,
      },
    });
    await prisma.projectMember.createMany({
      data: [managerId, ...memberIds].map((userId) => ({ projectId: project.id, userId, organizationId })),
    });
    let number = 1;
    const addTask = (data: { assigneeId?: string; status?: "TESTING"; isDeleted?: boolean } = {}) =>
      prisma.task.create({
        data: {
          projectId: project.id,
          number: number++,
          title: "Test",
          status: data.status ?? "BACKLOG",
          assigneeId: data.assigneeId ?? null,
          ...(data.isDeleted ? { deletedAt: new Date(), deletedById: managerId } : {}),
          ...audit,
        },
      });
    return { id: project.id, addTask };
  }

  async function remove(): Promise<void> {
    // Prisma allows 5 seconds by default, which is short when the database is far away.
    await prisma.$transaction(
      async (tx) => {
        await tx.task.deleteMany({ where: { project: { organizationId } } });
        await tx.feature.deleteMany({ where: { project: { organizationId } } });
        await tx.milestone.deleteMany({ where: { project: { organizationId } } });
        await tx.deadlineChangeHistory.deleteMany({ where: { project: { organizationId } } });
        await tx.activity.deleteMany({ where: { project: { organizationId } } });
        await tx.projectMember.deleteMany({ where: { organizationId } });
        await tx.project.deleteMany({ where: { organizationId } });
        await tx.invitation.deleteMany({ where: { organizationId } });
        await tx.user.updateMany({ where: { organizationId }, data: { createdById: null, updatedById: null } });
        await tx.user.deleteMany({ where: { organizationId } });
        await tx.skill.deleteMany({ where: { organizationId } });
        await tx.department.deleteMany({ where: { organizationId } });
        await tx.role.deleteMany({ where: { organizationId } });
        await tx.organization.delete({ where: { id: organizationId } });
      },
      { maxWait: 15_000, timeout: 25_000 },
    );
  }

  return { organizationId, roleIds, addUser, addProject, remove };
}

/** Signs in over HTTP and returns the cookie to send with later requests. */
export async function signIn(email: string, password = PASSWORD): Promise<string> {
  const response = await request(app).post("/api/v1/auth/login").send({ email, password });
  expect(response.status, response.text).toBe(200);
  const cookie = response.get("Set-Cookie")?.[0]?.split(";")[0];
  if (!cookie) throw new Error("Sign-in did not set a cookie.");
  return cookie;
}

export async function actorFor(email: string) {
  const cookie = await signIn(email);
  const actor = await findActor(cookie.slice(SESSION_COOKIE_NAME.length + 1));
  if (!actor) throw new Error("The new session has no actor.");
  return actor;
}
