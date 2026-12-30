import { DEFAULT_ROLES, type RoleKey, type TaskAction, type TaskStatusKey } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { allowedTaskActions, allowedTaskStatuses } from "../src/policies/task-policy.js";

const permissionsOf = (role: RoleKey) => new Set(DEFAULT_ROLES[role].permissions);
const task = (isOwn: boolean, status: TaskStatusKey = "TESTING") => ({ isOwn, status });

const ALL_ACTIONS: TaskAction[] = ["EDIT", "ASSIGN", "SET_DEADLINE", "DELETE", "MANAGE_SUBTASKS", "COMMENT", "ATTACH"];
const WORK_STATUSES: TaskStatusKey[] = ["BACKLOG", "ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"];
const OTHER_STATUSES: TaskStatusKey[] = [...WORK_STATUSES, "CANCELLED"];

/** Role, actions and statuses on someone else's task, then on the person's own task. The task is in testing. */
const MATRIX: [RoleKey, TaskAction[], TaskStatusKey[], TaskAction[], TaskStatusKey[]][] = [
  ["ADMIN", ALL_ACTIONS, OTHER_STATUSES, ALL_ACTIONS, OTHER_STATUSES],
  ["PROJECT_MANAGER", ALL_ACTIONS, OTHER_STATUSES, ALL_ACTIONS, OTHER_STATUSES],
  [
    "TEAM_LEAD",
    ["EDIT", "ASSIGN", "MANAGE_SUBTASKS", "COMMENT", "ATTACH"],
    OTHER_STATUSES,
    ["EDIT", "ASSIGN", "MANAGE_SUBTASKS", "COMMENT", "ATTACH"],
    OTHER_STATUSES,
  ],
  ["DEVELOPER", ["COMMENT"], [], ["MANAGE_SUBTASKS", "COMMENT", "ATTACH"], WORK_STATUSES],
  ["TESTER", ["COMMENT"], [], ["COMMENT", "ATTACH"], ["IN_PROGRESS", "COMPLETED"]],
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
    expect(allowedTaskStatuses(permissions, task(true, "IN_REVIEW"))).toEqual(["TESTING"]);
    expect(allowedTaskStatuses(permissions, task(true, "IN_PROGRESS"))).toEqual([]);
  });

  it("lets only people who manage tasks bring back a cancelled one", () => {
    expect(allowedTaskStatuses(permissionsOf("DEVELOPER"), task(true, "CANCELLED"))).toEqual([]);
    expect(allowedTaskStatuses(permissionsOf("TEAM_LEAD"), task(false, "CANCELLED"))).toContain("BACKLOG");
  });
});
