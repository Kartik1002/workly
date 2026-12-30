import { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as teamController from "../controllers/project-team.controller.js";
import * as projectsController from "../controllers/projects.controller.js";
import { requirePermission } from "../middlewares/authenticate.js";

/**
 * Reading needs no permission of its own: services answer 404 unless the person can reach the project. For changes,
 * `requirePermission` refuses early, and the services check the permission and the project again in their transaction.
 */
export const projectsRouter = Router();

const canManageTeam = requirePermission("project:manage_members");

projectsRouter.get("/", projectsController.listProjects);
projectsRouter.post("/", requirePermission("project:create"), projectsController.createProject);
projectsRouter.get("/:projectId", projectsController.getProject);
// Also archives and restores, with `isArchived`.
projectsRouter.patch("/:projectId", requirePermission("project:update"), projectsController.updateProject);

projectsRouter.get("/:projectId/access", accessController.projectAccess);
projectsRouter.get("/:projectId/tasks", projectsController.listTasks);
projectsRouter.get("/:projectId/deadlines", projectsController.listDeadlines);
projectsRouter.get("/:projectId/deadline-changes", projectsController.listDeadlineChanges);
projectsRouter.get("/:projectId/activity", projectsController.listActivity);

projectsRouter.get("/:projectId/members", teamController.listMembers);
projectsRouter.post("/:projectId/members", canManageTeam, teamController.addMember);
projectsRouter.patch("/:projectId/members/:userId", canManageTeam, teamController.updateMember);
projectsRouter.delete("/:projectId/members/:userId", canManageTeam, teamController.removeMember);
