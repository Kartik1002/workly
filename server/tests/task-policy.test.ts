// Tests what each role may do with a task.

import { DEFAULT_ROLES, type RoleKey, type TaskAction, type TaskStatusKey } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { allowedTaskActions, allowedTaskStatuses, canSetSubtaskStatus } from "../src/policies/task-policy.js";

const permissionsOf = (role: RoleKey) => new Set(DEFAULT_ROLES[role].permissions);
const task = (isOwn: boolean, status: TaskStatusKey = "TESTING", isReviewer = false) => ({ isOwn, status, isReviewer, isBlocked: false });

const ALL_ACTIONS: TaskAction[] = ["EDIT", "ASSIGN", "SET_DEADLINE", "DELETE", "MANAGE_SUBTASKS", "COMMENT", "ATTACH", "LOG_TIME"];
const WORK_STATUSES: TaskStatusKey[] = ["BACKLOG", "ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "COMPLETED"];
const OTHER_STATUSES: TaskStatusKey[] = [...WORK_STATUSES, "CANCELLED"];

/** Role, actions and statuses on someone else's task, then on the person's own task. The task is in testing. */
const MATRIX: [RoleKey, TaskAction[], TaskStatusKey[], TaskAction[], TaskStatusKey[]][] = [
  ["ADMIN", ALL_ACTIONS, OTHER_STATUSES, ALL_ACTIONS, OTHER_STATUSES],
  ["PROJECT_MANAGER", ALL_ACTIONS, OTHER_STATUSES, ALL_ACTIONS, OTHER_STATUSES],
  [
    "TEAM_LEAD",
    ["EDIT", "ASSIGN", "MANAGE_SUBTASKS", "COMMENT", "ATTACH", "LOG_TIME"],
    OTHER_STATUSES,
    ["EDIT", "ASSIGN", "MANAGE_SUBTASKS", "COMMENT", "ATTACH", "LOG_TIME"],
    OTHER_STATUSES,
  ],
  ["DEVELOPER", ["COMMENT"], [], ["MANAGE_SUBTASKS", "COMMENT", "ATTACH", "LOG_TIME"], WORK_STATUSES],
  ["TESTER", ["COMMENT"], [], ["COMMENT", "ATTACH", "LOG_TIME"], ["IN_PROGRESS", "COMPLETED"]],
  ["VIEWER", [], [], [], []],
];

describe("default task rules", () => {
  it.each(MATRIX)("%s", (role, othersActions, othersStatuses, ownActions, ownStatuses) => {
    const permissions = permissionsOf(role);
    expect(allowedTaskActions(permissions, task(false))).toEqual(othersActions);
    expect(allowedTaskStatuses(permissions, task(false))).toEqual(othersStatuses);
    expect(allowedTaskActions(permissions, task(true))).toEqual(ownActions);
    expect(allowedTaskStatuses(permissions, task(true))).toEqual(ownStatuses);
  });

  it("lets a tester pick up a reviewed task, but not touch unfinished work", () => {
    const permissions = permissionsOf("TESTER");
    expect(allowedTaskStatuses(permissions, task(true, "IN_REVIEW"))).toEqual(["IN_PROGRESS", "TESTING"]);
    expect(allowedTaskStatuses(permissions, task(true, "IN_PROGRESS"))).toEqual([]);
  });

  it("lets nobody complete a task that waits for another one", () => {
    for (const role of ["ADMIN", "DEVELOPER", "TESTER"] as const) {
      const free = allowedTaskStatuses(permissionsOf(role), task(true));
      expect(free).toContain("COMPLETED");
      expect(allowedTaskStatuses(permissionsOf(role), { ...task(true), isBlocked: true })).toEqual(free.filter((status) => status !== "COMPLETED"));
    }
  });

  it("lets reviewers pass work on or send it back, whatever their job", () => {
    for (const role of ["DEVELOPER", "TESTER"] as const) {
      const permissions = permissionsOf(role);
      expect(allowedTaskStatuses(permissions, task(false, "IN_REVIEW", true))).toEqual(["IN_PROGRESS", "TESTING"]);
      expect(allowedTaskStatuses(permissions, task(false, "TESTING", true))).toEqual(["IN_PROGRESS", "COMPLETED"]);
      expect(allowedTaskStatuses(permissions, task(false, "IN_PROGRESS", true))).toEqual([]);
    }
    expect(allowedTaskStatuses(permissionsOf("VIEWER"), task(false, "TESTING", true))).toEqual([]);
  });

  it("lets the owner of a subtask report progress, but not viewers", () => {
    const notOnTask = task(false);
    expect(canSetSubtaskStatus(permissionsOf("DEVELOPER"), notOnTask, true)).toBe(true);
    expect(canSetSubtaskStatus(permissionsOf("DEVELOPER"), notOnTask, false)).toBe(false);
    expect(canSetSubtaskStatus(permissionsOf("VIEWER"), notOnTask, true)).toBe(false);
  });

  it("lets only people who manage tasks bring back a cancelled one", () => {
    expect(allowedTaskStatuses(permissionsOf("DEVELOPER"), task(true, "CANCELLED"))).toEqual([]);
    expect(allowedTaskStatuses(permissionsOf("TEAM_LEAD"), task(false, "CANCELLED"))).toContain("BACKLOG");
  });
});
