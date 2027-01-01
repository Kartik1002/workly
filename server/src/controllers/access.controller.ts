// Tells the web app what the person may do with one project or task.

import { type ApiSuccessResponse, idSchema, type ProjectAccess, type TaskAccess } from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import { getProjectAccess, getTaskAccess } from "../services/authorization.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function projectAccess(req: Request, res: Response<ApiSuccessResponse<ProjectAccess>>): Promise<void> {
  res.json({ data: await getProjectAccess(getActor(req), parseInput(idSchema, req.params.projectId)) });
}

export async function taskAccess(req: Request, res: Response<ApiSuccessResponse<TaskAccess>>): Promise<void> {
  res.json({ data: await getTaskAccess(getActor(req), parseInput(idSchema, req.params.taskId)) });
}
