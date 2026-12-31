// Reads all routes from Express, for tests that must cover every one of them.

import type { Router } from "express";

import { apiRouter } from "../src/routes/index.js";
import { projectsRouter } from "../src/routes/projects.routes.js";
import { tasksRouter } from "../src/routes/tasks.routes.js";
import { usersRouter } from "../src/routes/users.routes.js";

export type Method = "get" | "post" | "put" | "patch" | "delete";
export interface ApiRoute {
  method: Method;
  /** With its parameters, such as /tasks/:taskId. */
  path: string;
}

/** Express does not keep the prefix of a nested router, so they are listed here. */
const ROUTERS: [string, Router][] = [["", apiRouter], ["/projects", projectsRouter], ["/tasks", tasksRouter], ["/users", usersRouter]];

/** Every route behind the sign-in check, read from the routers, so a new route is tested without changing a test. */
export function listProtectedRoutes(): ApiRoute[] {
  return ROUTERS.flatMap(([prefix, router]) =>
    router.stack.flatMap(({ route }) =>
      route
        ? route.stack.flatMap(({ method }) => {
            const found = { method: method as Method, path: `${prefix}${route.path === "/" ? "" : route.path}` };
            return found;
          })
        : [],
    ),
  ).filter((route, index, all) => all.findIndex((other) => other.method === route.method && other.path === route.path) === index);
}

/** Nested routers that `listProtectedRoutes` must know. */
export const nestedRouterCount = apiRouter.stack.filter(({ route, handle }) => !route && "stack" in handle).length;
