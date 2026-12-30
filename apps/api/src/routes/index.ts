import { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as usersController from "../controllers/users.controller.js";
import { authenticate, requirePermission } from "../middlewares/authenticate.js";
import { authRouter } from "./auth.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);

// Everything below requires a session, so a new route is protected unless someone moves it above this line.
apiRouter.use(authenticate);

apiRouter.get("/users", requirePermission("user:read"), usersController.listUsers);
apiRouter.post("/users", requirePermission("user:manage"), usersController.createUser);
apiRouter.patch("/users/:userId", requirePermission("user:manage"), usersController.updateUser);
apiRouter.get("/roles", requirePermission("role:manage"), usersController.listRoles);
apiRouter.put("/roles/:roleId/permissions", requirePermission("role:manage"), usersController.updateRolePermissions);

apiRouter.get("/projects/:projectId/access", accessController.projectAccess);
apiRouter.get("/tasks/:taskId/access", accessController.taskAccess);
