// Tests the rules that PostgreSQL itself enforces, even if the API has a bug.

import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it } from "vitest";

import { type Db, prisma } from "../../src/database/prisma.js";
import { createOrganization, syncPermissions } from "../../src/services/organization.service.js";
import type { Prisma } from "../../src/generated/prisma/client.js";

/**
 * Checks that PostgreSQL itself refuses invalid data. Every test runs in a transaction that is always rolled
 * back, so nothing is left in the database.
 */

type Tx = Db;

class Rollback extends Error {}

async function inRollback(test: (tx: Tx) => Promise<void>): Promise<void> {
  try {
    await prisma.$transaction(
      async (tx) => {
        await test(tx);
        throw new Rollback();
      },
      { maxWait: 15_000, timeout: 25_000 },
    );
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
}

/** Runs `action` on fresh records and expects the database to refuse it because of `constraint`. */
async function expectRefused(constraint: string, action: (tx: Tx, data: Fixture) => Promise<unknown>): Promise<void> {
  let failure: unknown;
  await inRollback(async (tx) => {
    const data = await createFixture(tx);
    try {
      await action(tx, data);
    } catch (error) {
      failure = error;
    }
  });
  expect(failure, "the database accepted invalid data").toBeDefined();
  const { message, meta } = failure as { message: string; meta?: unknown };
  expect(`${message} ${JSON.stringify(meta)}`).toContain(constraint);
}

const day = (value: string): Date => new Date(value);

async function createFixture(tx: Tx) {
  const suffix = randomUUID();
  await syncPermissions(tx);
  const { organizationId, roleIds } = await createOrganization(tx, "Test company");
  const other = await createOrganization(tx, "Other test company");
  const newUser = (name: string, organization = { organizationId, roleIds }) =>
    tx.user.create({
      data: { name, email: `${name}-${suffix}@test.example`, jobTitle: "Test", joinedAt: day("2026-01-01"), organizationId: organization.organizationId, roleId: organization.roleIds.DEVELOPER },
    });
  const member = await newUser("member");
  const outsider = await newUser("outsider");
  const foreigner = await newUser("foreigner", other);

  const newProject = async (key: string) => {
    const project = await tx.project.create({
      data: {
        organizationId,
        key: `${key}${suffix.replaceAll("-", "").slice(0, 8).toUpperCase()}`,
        name: "Test",
        client: "Test",
        description: "",
        startDate: day("2026-01-01"),
        endDate: day("2026-12-31"),
        managerId: member.id,
        createdById: member.id,
        updatedById: member.id,
      },
    });
    await tx.projectMember.create({ data: { organizationId, projectId: project.id, userId: member.id } });
    return project;
  };
  const project = await newProject("A");
  const otherProject = await newProject("B");

  const audit = { createdById: member.id, updatedById: member.id };
  const milestone = await tx.milestone.create({
    data: { projectId: project.id, name: "M", dueDate: day("2026-06-01"), ...audit },
  });
  const otherMilestone = await tx.milestone.create({
    data: { projectId: otherProject.id, name: "M", dueDate: day("2026-06-01"), ...audit },
  });
  const feature = await tx.feature.create({
    data: { projectId: project.id, milestoneId: milestone.id, name: "F", ...audit },
  });
  const task = await tx.task.create({
    data: { projectId: project.id, number: 1, title: "Test", assigneeId: member.id, ...audit },
  });
  return { organizationId, other, member, outsider, foreigner, project, otherProject, milestone, otherMilestone, feature, task, audit };
}

type Fixture = Awaited<ReturnType<typeof createFixture>>;

afterAll(() => prisma.$disconnect());

describe("people", () => {
  it("refuses the same email in different letter case", () =>
    expectRefused("email", (tx, { member }) =>
      tx.user.create({
        data: { name: "Copy", email: member.email.toUpperCase(), jobTitle: "Test", joinedAt: day("2026-01-01"), organizationId: member.organizationId, roleId: member.roleId },
      }),
    ));

  it("refuses to delete a user who is still referenced", () =>
    expectRefused("violat", (tx, { member }) => tx.user.delete({ where: { id: member.id } })));

  it("refuses to delete a skill that someone has", () =>
    expectRefused("violat", async (tx, { organizationId, member }) => {
      const skill = await tx.skill.create({ data: { organizationId, name: "Test" } });
      await tx.userSkill.create({ data: { organizationId, userId: member.id, skillId: skill.id } });
      await tx.skill.delete({ where: { id: skill.id } });
    }));

  it.each([
    ["a type that browsers can run", "user_avatars_type_check", "image/svg+xml", 10],
    ["more than 256 KB", "user_avatars_size_check", "image/png", 256 * 1024 + 1],
  ])("refuses a picture with %s", (_name, constraint, mimeType, size) =>
    expectRefused(constraint, (tx, { member }) =>
      tx.userAvatar.create({ data: { userId: member.id, mimeType, data: new Uint8Array(size) } }),
    ),
  );

  it.each([0, 101])("refuses an allocation of %i percent", (allocationPercent) =>
    expectRefused("project_members_allocation_check", (tx, { project, member }) =>
      tx.projectMember.update({ where: { projectId_userId: { projectId: project.id, userId: member.id } }, data: { allocationPercent } }),
    ),
  );
});

describe("companies stay separate", () => {
  it("refuses a project member from another company", () =>
    expectRefused("project_members_user_id_organization_id_fkey", (tx, { organizationId, project, foreigner }) =>
      tx.projectMember.create({ data: { organizationId, projectId: project.id, userId: foreigner.id } }),
    ));

  it("refuses a manager from another company", () =>
    expectRefused("projects_manager_id_organization_id_fkey", (tx, { project, foreigner }) =>
      tx.project.update({ where: { id: project.id }, data: { managerId: foreigner.id } }),
    ));

  it("refuses a role from another company", () =>
    expectRefused("users_role_id_organization_id_fkey", (tx, { member, other }) =>
      tx.user.update({ where: { id: member.id }, data: { roleId: other.roleIds.ADMIN } }),
    ));
});

describe("links stay inside one project", () => {
  it("refuses an assignee who is not a project member", () =>
    expectRefused("tasks_project_id_assignee_id_fkey", (tx, { task, outsider }) =>
      tx.task.update({ where: { id: task.id }, data: { assigneeId: outsider.id } }),
    ));

  it("refuses a collaborator who is not a project member", () =>
    expectRefused("task_collaborators_project_id_user_id_fkey", (tx, { task, project, outsider }) =>
      tx.taskCollaborator.create({ data: { taskId: task.id, projectId: project.id, userId: outsider.id } }),
    ));

  it("refuses a collaborator row that names another project", () =>
    expectRefused("task_collaborators_task_id_project_id_fkey", (tx, { task, otherProject, member }) =>
      tx.taskCollaborator.create({ data: { taskId: task.id, projectId: otherProject.id, userId: member.id } }),
    ));

  it("refuses a milestone from another project", () =>
    expectRefused("tasks_milestone_id_project_id_fkey", (tx, { task, otherMilestone }) =>
      tx.task.update({ where: { id: task.id }, data: { milestoneId: otherMilestone.id } }),
    ));

  it("refuses to remove a member who still has tasks", () =>
    expectRefused("tasks_project_id_assignee_id_fkey", (tx, { project, member }) =>
      tx.projectMember.delete({ where: { projectId_userId: { projectId: project.id, userId: member.id } } }),
    ));
});

describe("task rules", () => {
  const cases: [string, string, (data: Fixture) => Prisma.TaskUncheckedUpdateInput][] = [
    ["a due date before the start date", "tasks_dates_check", () => ({ startDate: day("2026-05-02"), dueDate: day("2026-05-01") })],
    ["a completed task without a completion time", "tasks_completion_check", () => ({ status: "COMPLETED" })],
    ["a completion time on an open task", "tasks_completion_check", () => ({ completedAt: new Date() })],
    [
      "a milestone and a feature together",
      "tasks_milestone_or_feature_check",
      ({ milestone, feature }) => ({ milestoneId: milestone.id, featureId: feature.id }),
    ],
    ["a deletion without the person who did it", "tasks_deletion_check", () => ({ deletedAt: new Date() })],
  ];

  it.each(cases)("refuses %s", (_name, constraint, change) =>
    expectRefused(constraint, (tx, data) => tx.task.update({ where: { id: data.task.id }, data: change(data) })),
  );

  it("refuses the same task number twice in one project", () =>
    expectRefused("Unique constraint", (tx, { project, audit }) =>
      tx.task.create({ data: { projectId: project.id, number: 1, title: "Copy", ...audit } }),
    ));
});

describe("project and milestone rules", () => {
  it("refuses a forecast before the start date", () =>
    expectRefused("projects_forecast_check", (tx, { project }) =>
      tx.project.update({ where: { id: project.id }, data: { forecastDate: day("2025-12-31") } }),
    ));

  it("refuses an archived project without the person who archived it", () =>
    expectRefused("projects_archive_check", (tx, { project }) =>
      tx.project.update({ where: { id: project.id }, data: { archivedAt: new Date() } }),
    ));

  const cases: [string, string, Prisma.MilestoneUncheckedUpdateInput][] = [
    ["a due date before the start date", "milestones_dates_check", { startDate: day("2026-06-02") }],
    ["a completed milestone without a completion date", "milestones_completion_check", { status: "COMPLETED" }],
    ["a completion date on an open milestone", "milestones_completion_check", { completedOn: day("2026-06-01") }],
  ];
  it.each(cases)("refuses %s", (_name, constraint, data) =>
    expectRefused(constraint, (tx, { milestone }) => tx.milestone.update({ where: { id: milestone.id }, data })),
  );

  it("refuses a milestone owner who is not a project member", () =>
    expectRefused("milestones_project_id_owner_id_fkey", (tx, { milestone, outsider }) =>
      tx.milestone.update({ where: { id: milestone.id }, data: { ownerId: outsider.id } }),
    ));
});

describe("task plans", () => {
  it("refuses an estimate of zero", () =>
    expectRefused("tasks_estimate_check", (tx, { task }) => tx.task.update({ where: { id: task.id }, data: { estimateMinutes: 0 } })));

  it("refuses a reviewer from outside the project", () =>
    expectRefused("tasks_project_id_reviewer_id_fkey", (tx, { task, outsider }) =>
      tx.task.update({ where: { id: task.id }, data: { reviewerId: outsider.id } }),
    ));

  it("refuses a subtask owner from outside the project", () =>
    expectRefused("subtasks_project_id_owner_id_fkey", (tx, { task, outsider, audit }) =>
      tx.subtask.create({
        data: { taskId: task.id, projectId: task.projectId, ownerId: outsider.id, title: "Step", position: 0, ...audit },
      }),
    ));

  it("refuses a subtask that names another project than its task", () =>
    expectRefused("subtasks_task_id_project_id_fkey", (tx, { task, audit }) =>
      tx.subtask.create({ data: { taskId: task.id, projectId: randomUUID(), title: "Step", position: 0, ...audit } }),
    ));
});

describe("history", () => {
  it("refuses a deadline change without a target", () =>
    expectRefused("deadline_change_history_target_check", (tx, { member }) =>
      tx.deadlineChangeHistory.create({ data: { newDate: day("2026-05-01"), changedById: member.id } }),
    ));

  it("refuses a deadline change with two targets", () =>
    expectRefused("deadline_change_history_target_check", (tx, { member, task, project }) =>
      tx.deadlineChangeHistory.create({
        data: { taskId: task.id, projectId: project.id, newDate: day("2026-05-01"), changedById: member.id },
      }),
    ));

  it("refuses a forecast for a milestone", () =>
    expectRefused("deadline_change_history_kind_check", (tx, { member, milestone }) =>
      tx.deadlineChangeHistory.create({
        data: { kind: "FORECAST", milestoneId: milestone.id, newDate: day("2026-05-01"), changedById: member.id },
      }),
    ));

  it("refuses a status change that changes nothing", () =>
    expectRefused("task_status_history_change_check", (tx, { member, task }) =>
      tx.taskStatusHistory.create({
        data: { taskId: task.id, fromStatus: "TESTING", toStatus: "TESTING", changedById: member.id },
      }),
    ));
});

describe("deleting tasks", () => {
  it("restores a soft-deleted task with its content", () =>
    inRollback(async (tx) => {
      const { task, member, audit } = await createFixture(tx);
      await tx.subtask.create({ data: { taskId: task.id, projectId: task.projectId, title: "Step", position: 0, ...audit } });
      await tx.task.update({ where: { id: task.id }, data: { deletedAt: new Date(), deletedById: member.id } });
      const restored = await tx.task.update({
        where: { id: task.id },
        data: { deletedAt: null, deletedById: null },
        include: { subtasks: true },
      });
      expect(restored.deletedAt).toBeNull();
      expect(restored.subtasks).toHaveLength(1);
    }));

  it("removes a purged task's content but keeps the project's activity", () =>
    inRollback(async (tx) => {
      const { task, project, member } = await createFixture(tx);
      await tx.comment.create({ data: { taskId: task.id, authorId: member.id, body: "Hello" } });
      await tx.activity.createMany({
        data: [
          { projectId: project.id, taskId: task.id, actorId: member.id, action: "COMMENTED" },
          { projectId: project.id, action: "PURGED", detail: "Test" },
        ],
      });
      await tx.task.delete({ where: { id: task.id } });
      expect(await tx.comment.count({ where: { taskId: task.id } })).toBe(0);
      const left = await tx.activity.findMany({ where: { projectId: project.id } });
      expect(left.map((entry) => entry.action)).toEqual(["PURGED"]);
    }));
});
