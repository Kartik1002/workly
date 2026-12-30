import type { Task, TaskBoard, TaskStatusKey } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { describeActivity } from "@/components/shared/activity-feed";
import { readPlacement } from "@/features/tasks/task-dialog";
import { moveCard } from "@/lib/board";
import { formatEffort, hoursToMinutes, minutesToHours } from "@/lib/effort";

const card = (id: string, status: TaskStatusKey) =>
  ({ id, status, access: { actions: [], statuses: ["IN_REVIEW", "BLOCKED"] } }) as unknown as Task;

const board: TaskBoard = [
  // More tasks than cards: the column shows only its first ones.
  { status: "IN_PROGRESS", total: 30, tasks: [card("a", "IN_PROGRESS"), card("b", "IN_PROGRESS")] },
  { status: "IN_REVIEW", total: 1, tasks: [card("c", "IN_REVIEW")] },
];

describe("moving a card", () => {
  it("puts it on top of its new column and corrects both totals", () => {
    const [from, to] = moveCard(board, "a", "IN_REVIEW");
    expect([from?.total, from?.tasks.map((task) => task.id)]).toEqual([29, ["b"]]);
    expect([to?.total, to?.tasks.map((task) => task.id)]).toEqual([2, ["a", "c"]]);
    expect(to?.tasks[0]).toMatchObject({ status: "IN_REVIEW", access: { statuses: [] } });
  });

  it("leaves the board alone for the same column or an unknown card, and never changes its input", () => {
    expect(moveCard(board, "a", "IN_PROGRESS")).toBe(board);
    expect(moveCard(board, "missing", "IN_REVIEW")).toBe(board);
    expect(board[0]?.tasks).toHaveLength(2);
  });
});

describe("task forms", () => {
  it("converts hours to whole minutes and back", () => {
    expect([hoursToMinutes(""), hoursToMinutes("1.5"), hoursToMinutes("0.33")]).toEqual([null, 90, 20]);
    expect([minutesToHours(null), minutesToHours(90), minutesToHours(20)]).toEqual(["", "1.5", "0.33"]);
    expect([formatEffort(90), formatEffort(120), formatEffort(20)]).toEqual(["1 h 30 min", "2 h", "20 min"]);
  });

  it("sends a feature or a milestone, and clears both for none", () => {
    expect(readPlacement("feature:1")).toEqual({ featureId: "1" });
    expect(readPlacement("milestone:2")).toEqual({ milestoneId: "2" });
    expect(readPlacement("")).toEqual({ featureId: null, milestoneId: null });
  });

  it("words changes of people", () => {
    const task = { id: "1", key: "ATL-1", title: "Test" };
    expect(describeActivity({ action: "ASSIGNEE_CHANGED", detail: "Mei Tanaka", task })).toBe("assigned the task to Mei Tanaka");
    expect(describeActivity({ action: "ASSIGNEE_CHANGED", detail: null, task })).toBe("removed the assignee");
  });
});
