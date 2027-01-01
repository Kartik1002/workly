// Routes under /projects, with the permission each one needs.

import { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as exportsController from "../controllers/exports.controller.js";
import * as planController from "../controllers/project-plan.controller.js";
import * as teamController from "../controllers/project-team.controller.js";
import * as projectsController from "../controllers/projects.controller.js";
import { requirePermission } from "../middlewares/authenticate.js";
import { limitExports } from "../middlewares/rate-limits.js";

/**
 * Reading needs no permission of its own: services answer 404 unless the person can reach the project. For changes,
 * `requirePermission` refuses early, and the services check the permission and the project again in their transaction.
 */
export const projectsRouter = Router();

const canManageTeam = requirePermission("project:manage_members");
const canPlan = requirePermission("milestone:manage");

projectsRouter.get("/", projectsController.listProjects);
projectsRouter.post("/", requirePermission("project:create"), projectsController.createProject);
// Before "/:projectId", which would otherwise read the word as an ID.
projectsRouter.get("/export", limitExports, exportsController.projects);
projectsRouter.get("/:projectId", projectsController.getProject);
// Also archives and restores, with `isArchived`.
projectsRouter.patch("/:projectId", requirePermission("project:update"), projectsController.updateProject);

projectsRouter.get("/:projectId/access", accessController.projectAccess);
projectsRouter.get("/:projectId/deadlines", projectsController.listDeadlines);
projectsRouter.get("/:projectId/deadline-changes", projectsController.listDeadlineChanges);
projectsRouter.get("/:projectId/activity", projectsController.listActivity);

projectsRouter.get("/:projectId/members", teamController.listMembers);
projectsRouter.post("/:projectId/members", canManageTeam, teamController.addMember);
projectsRouter.patch("/:projectId/members/:userId", canManageTeam, teamController.updateMember);
projectsRouter.delete("/:projectId/members/:userId", canManageTeam, teamController.removeMember);

projectsRouter.get("/:projectId/milestones", planController.listMilestones);
projectsRouter.post("/:projectId/milestones", canPlan, planController.createMilestone);
projectsRouter.patch("/:projectId/milestones/:milestoneId", canPlan, planController.updateMilestone);
projectsRouter.delete("/:projectId/milestones/:milestoneId", canPlan, planController.deleteMilestone);

projectsRouter.get("/:projectId/features", planController.listFeatures);
projectsRouter.post("/:projectId/features", canPlan, planController.createFeature);
projectsRouter.patch("/:projectId/features/:featureId", canPlan, planController.updateFeature);
projectsRouter.delete("/:projectId/features/:featureId", canPlan, planController.deleteFeature);
