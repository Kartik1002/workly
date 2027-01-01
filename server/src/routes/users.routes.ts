// Routes under /users, with the permission each one needs.

import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES } from "@workly/shared";
import express, { Router } from "express";

import * as exportsController from "../controllers/exports.controller.js";
import * as usersController from "../controllers/users.controller.js";
import * as workController from "../controllers/work.controller.js";
import { requirePermission, requirePermissionOrSelf } from "../middlewares/authenticate.js";
import { limitExports } from "../middlewares/rate-limits.js";

export const usersRouter = Router();

const canManage = requirePermission("user:manage");
const canReadOne = requirePermissionOrSelf("user:read");
const canChangePicture = requirePermissionOrSelf("user:manage");
/** Reads the picture as raw bytes. Placed after the permission check, so nobody else can make the API buffer it. */
const readPicture = express.raw({ type: [...AVATAR_MIME_TYPES], limit: AVATAR_MAX_BYTES });

usersRouter.get("/", requirePermission("user:read"), usersController.listUsers);
// Before "/:userId", which would otherwise read the word as an ID.
usersRouter.get("/export", requirePermission("user:read"), limitExports, exportsController.people);
usersRouter.post("/", canManage, usersController.createUser);

// There is no DELETE: people stay in the history of projects and tasks. `isActive: false` ends their access.
usersRouter.get("/:userId", canReadOne, usersController.getUser);
usersRouter.patch("/:userId", canManage, usersController.updateUser);

usersRouter.get("/:userId/work", canReadOne, workController.userWork);
usersRouter.get("/:userId/allocations", canReadOne, workController.listAllocations);

usersRouter.get("/:userId/avatar", canReadOne, usersController.getAvatar);
usersRouter.put("/:userId/avatar", canChangePicture, readPicture, usersController.saveAvatar);
usersRouter.delete("/:userId/avatar", canChangePicture, usersController.deleteAvatar);
