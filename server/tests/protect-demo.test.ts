// Tests what visitors of a shared demo company may change. Every new route is closed to them unless it is added here as well.

import { describe, expect, it } from "vitest";

import { isAllowedInDemo } from "../src/middlewares/protect-demo.js";
import { listProtectedRoutes } from "./list-routes.js";

const toUrl = (path: string) => path.replace(/:\w+/g, "0199d9d2-7c11-7a4e-9a53-0d8a1f0e4c11");
const routes = listProtectedRoutes();

describe("a demo company", () => {
  it("lets visitors work on tasks, and change nothing else", () => {
    const open = routes.filter(({ method, path }) => method !== "get" && isAllowedInDemo(method.toUpperCase(), toUrl(path)));
    expect(open.map(({ method, path }) => `${method} ${path}`).sort()).toEqual([
      "delete /tasks/:taskId",
      "delete /tasks/:taskId/blockers/:blockerId",
      "delete /tasks/:taskId/comments/:commentId",
      "patch /notifications/:notificationId",
      "patch /tasks/:taskId",
      "patch /tasks/:taskId/subtasks/:subtaskId",
      "post /notifications/read-all",
      "post /tasks",
      "post /tasks/:taskId/blockers",
      "post /tasks/:taskId/comments",
      "post /tasks/:taskId/restore",
      "post /tasks/:taskId/subtasks",
      "post /tasks/:taskId/time",
    ]);
  });

  it("can be read completely", () => {
    for (const { path } of routes.filter(({ method }) => method === "get")) expect(isAllowedInDemo("GET", toUrl(path))).toBe(true);
  });

  it.each(["/tasks/../users/1", "/tasks/1/purge", "/Tasks", "/tasks/", "/auth/change-password", "/auth/me"])("closes POST %s", (path) => {
    expect(isAllowedInDemo("POST", path)).toBe(false);
  });
});
