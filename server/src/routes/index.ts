// All routes of the API. Everything after `authenticate` needs a session.

import { Router } from "express";

import * as dashboardController from "../controllers/dashboard.controller.js";
import * as exportsController from "../controllers/exports.controller.js";
import * as invitationsController from "../controllers/invitations.controller.js";
import * as notificationsController from "../controllers/notifications.controller.js";
import * as settingsController from "../controllers/settings.controller.js";
import * as skillsController from "../controllers/skills.controller.js";
import * as timeController from "../controllers/time.controller.js";
import * as usersController from "../controllers/users.controller.js";
import * as workController from "../controllers/work.controller.js";
import { authenticate, requirePermission } from "../middlewares/authenticate.js";
import { protectDemo } from "../middlewares/protect-demo.js";
import { limitAllRequests, limitExports } from "../middlewares/rate-limits.js";
import { authRouter } from "./auth.routes.js";
import { healthRouter } from "./health.routes.js";
import { jobsRouter } from "./jobs.routes.js";
import { projectsRouter } from "./projects.routes.js";
import { tasksRouter } from "./tasks.routes.js";
import { usersRouter } from "./users.routes.js";

export const apiRouter = Router();

// Before the limit: the hosting platform asks often, and must never be told to wait.
apiRouter.use("/health", healthRouter);
apiRouter.use(limitAllRequests);
apiRouter.use("/auth", authRouter);
apiRouter.use("/jobs", jobsRouter);

// Everything below requires a session, so a new route is protected unless someone moves it above this line.
apiRouter.use(authenticate);
apiRouter.use(protectDemo);

apiRouter.use("/users", usersRouter);
apiRouter.get("/allocations", requirePermission("user:read"), workController.listAllocations);

apiRouter.get("/departments", requirePermission("user:read"), skillsController.listDepartments);
apiRouter.post("/departments", requirePermission("user:manage"), skillsController.createDepartment);
apiRouter.get("/skills", requirePermission("user:read"), skillsController.listSkills);
apiRouter.post("/skills", requirePermission("user:manage"), skillsController.createSkill);
apiRouter.patch("/skills/:skillId", requirePermission("user:manage"), skillsController.renameSkill);
apiRouter.delete("/skills/:skillId", requirePermission("user:manage"), skillsController.deleteSkill);

apiRouter.get("/invitations", requirePermission("user:manage"), invitationsController.listInvitations);
apiRouter.post("/invitations", requirePermission("user:manage"), invitationsController.createInvitation);
apiRouter.delete("/invitations/:invitationId", requirePermission("user:manage"), invitationsController.revokeInvitation);

// Company or project numbers need a permission. The personal dashboard is only ever about the person who asks.
apiRouter.get("/dashboard/reports", requirePermission("report:view"), dashboardController.getReports);
apiRouter.get("/dashboard/me", dashboardController.getPersonal);

// Everyone may ask. Without `report:view` the service only ever answers about the person who asks.
apiRouter.get("/reports/time", timeController.getReport);
apiRouter.get("/reports/time/tasks", timeController.listByTask);
apiRouter.get("/reports/time/export", limitExports, exportsController.time);

// Always the person's own, so there is no permission to check.
apiRouter.get("/changes", notificationsController.changes);
apiRouter.get("/notifications", notificationsController.listNotifications);
apiRouter.get("/notifications/unread-count", notificationsController.getUnreadCount);
apiRouter.post("/notifications/read-all", notificationsController.markAllRead);
apiRouter.patch("/notifications/:notificationId", notificationsController.updateNotification);

// People managers read the roles to choose one for an account.
apiRouter.get("/roles", requirePermission("role:manage", "user:manage"), usersController.listRoles);
apiRouter.put("/roles/:roleId/permissions", requirePermission("role:manage"), usersController.updateRolePermissions);

apiRouter.put("/settings/company", requirePermission("organization:manage"), settingsController.updateCompany);
apiRouter.get("/settings/trash", requirePermission("organization:manage"), settingsController.getTrashPolicy);
apiRouter.put("/settings/trash", requirePermission("organization:manage"), settingsController.updateTrashPolicy);

apiRouter.use("/projects", projectsRouter);
apiRouter.use("/tasks", tasksRouter);
