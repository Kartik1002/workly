import { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as tasksController from "../controllers/tasks.controller.js";
import { requirePermission } from "../middlewares/authenticate.js";

/**
 * What someone may change depends on the task as well as on their role: a developer moves only their own tasks. The
 * services therefore decide, inside their transaction. `requirePermission` is used where the role alone is enough.
 */
export const tasksRouter = Router();

const canDelete = requirePermission("task:delete");

tasksRouter.get("/", tasksController.listTasks);
tasksRouter.post("/", requirePermission("task:create", "bug:report"), tasksController.createTask);
// Before "/:taskId", which would otherwise read these words as an ID.
tasksRouter.get("/board", tasksController.getBoard);
tasksRouter.get("/trash", canDelete, tasksController.listDeletedTasks);

tasksRouter.get("/:taskId", tasksController.getTask);
tasksRouter.patch("/:taskId", tasksController.updateTask);
tasksRouter.delete("/:taskId", canDelete, tasksController.deleteTask);
tasksRouter.post("/:taskId/restore", canDelete, tasksController.restoreTask);
tasksRouter.get("/:taskId/access", accessController.taskAccess);
tasksRouter.get("/:taskId/activity", tasksController.listActivity);

tasksRouter.post("/:taskId/subtasks", tasksController.createSubtask);
tasksRouter.patch("/:taskId/subtasks/:subtaskId", tasksController.updateSubtask);
tasksRouter.delete("/:taskId/subtasks/:subtaskId", tasksController.deleteSubtask);
