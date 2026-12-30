import { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as skillsController from "../controllers/skills.controller.js";
import * as usersController from "../controllers/users.controller.js";
import * as workController from "../controllers/work.controller.js";
import { authenticate, requirePermission } from "../middlewares/authenticate.js";
import { authRouter } from "./auth.routes.js";
import { healthRouter } from "./health.routes.js";
import { projectsRouter } from "./projects.routes.js";
import { usersRouter } from "./users.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);

// Everything below requires a session, so a new route is protected unless someone moves it above this line.
apiRouter.use(authenticate);

apiRouter.use("/users", usersRouter);
apiRouter.get("/allocations", requirePermission("user:read"), workController.listAllocations);

apiRouter.get("/departments", requirePermission("user:read"), skillsController.listDepartments);
apiRouter.post("/departments", requirePermission("user:manage"), skillsController.createDepartment);
apiRouter.get("/skills", requirePermission("user:read"), skillsController.listSkills);
apiRouter.post("/skills", requirePermission("user:manage"), skillsController.createSkill);
apiRouter.patch("/skills/:skillId", requirePermission("user:manage"), skillsController.renameSkill);
apiRouter.delete("/skills/:skillId", requirePermission("user:manage"), skillsController.deleteSkill);

// People managers read the roles to choose one for an account.
apiRouter.get("/roles", requirePermission("role:manage", "user:manage"), usersController.listRoles);
apiRouter.put("/roles/:roleId/permissions", requirePermission("role:manage"), usersController.updateRolePermissions);

apiRouter.use("/projects", projectsRouter);
apiRouter.get("/tasks/:taskId/access", accessController.taskAccess);
