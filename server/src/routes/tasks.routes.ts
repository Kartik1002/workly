// Routes under /tasks. Rules that depend on the task itself are checked in the services.

import { ATTACHMENT_MAX_BYTES } from "@workly/shared";
import express, { Router } from "express";

import * as accessController from "../controllers/access.controller.js";
import * as exportsController from "../controllers/exports.controller.js";
import * as collaborationController from "../controllers/task-collaboration.controller.js";
import * as tasksController from "../controllers/tasks.controller.js";
import * as timeController from "../controllers/time.controller.js";
import { requirePermission } from "../middlewares/authenticate.js";
import { limitExports, limitUploads } from "../middlewares/rate-limits.js";

/**
 * What someone may change depends on the task as well as on their role: a developer moves only their own tasks. The
 * services therefore decide, inside their transaction. `requirePermission` is used where the role alone is enough.
 */
export const tasksRouter = Router();

const canDelete = requirePermission("task:delete");
/** Reads the file as raw bytes. Placed after the permission check, so nobody else can make the API buffer it. */
const readFile = express.raw({ type: "application/octet-stream", limit: ATTACHMENT_MAX_BYTES });

tasksRouter.get("/", tasksController.listTasks);
tasksRouter.post("/", requirePermission("task:create", "bug:report"), tasksController.createTask);
// Before "/:taskId", which would otherwise read these words as an ID.
tasksRouter.get("/export", limitExports, exportsController.tasks);
tasksRouter.get("/board", tasksController.getBoard);
tasksRouter.get("/trash", canDelete, tasksController.listDeletedTasks);

tasksRouter.get("/:taskId", tasksController.getTask);
tasksRouter.patch("/:taskId", tasksController.updateTask);
tasksRouter.delete("/:taskId", canDelete, tasksController.deleteTask);
tasksRouter.post("/:taskId/restore", canDelete, tasksController.restoreTask);
// Only for a task that is already in the trash, and only with the typed confirmation.
tasksRouter.post("/:taskId/purge", requirePermission("task:purge"), tasksController.purgeTask);
tasksRouter.get("/:taskId/access", accessController.taskAccess);
tasksRouter.get("/:taskId/activity", tasksController.listActivity);

tasksRouter.post("/:taskId/subtasks", tasksController.createSubtask);
tasksRouter.patch("/:taskId/subtasks/:subtaskId", tasksController.updateSubtask);
tasksRouter.delete("/:taskId/subtasks/:subtaskId", tasksController.deleteSubtask);

tasksRouter.post("/:taskId/blockers", tasksController.addBlocker);
tasksRouter.delete("/:taskId/blockers/:blockerId", tasksController.removeBlocker);

tasksRouter.get("/:taskId/time", timeController.listTaskTime);
tasksRouter.post("/:taskId/time", timeController.logTime);
tasksRouter.delete("/:taskId/time/:timeEntryId", timeController.deleteEntry);

tasksRouter.get("/:taskId/comments", collaborationController.listComments);
tasksRouter.post("/:taskId/comments", requirePermission("comment:create"), collaborationController.addComment);
tasksRouter.patch("/:taskId/comments/:commentId", requirePermission("comment:create"), collaborationController.updateComment);
tasksRouter.delete("/:taskId/comments/:commentId", requirePermission("comment:create", "comment:moderate"), collaborationController.deleteComment);

tasksRouter.get("/:taskId/attachments", collaborationController.listAttachments);
tasksRouter.post("/:taskId/attachments", requirePermission("attachment:create"), limitUploads, readFile, collaborationController.addAttachment);
tasksRouter.get("/:taskId/attachments/:attachmentId/link", collaborationController.getAttachmentLink);
tasksRouter.delete("/:taskId/attachments/:attachmentId", collaborationController.deleteAttachment);
