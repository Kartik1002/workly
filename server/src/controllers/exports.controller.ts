// Downloads of lists as CSV files.

import { listProjectsQuerySchema, listTasksQuerySchema, listUsersQuerySchema, timeReportQuerySchema } from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as exportService from "../services/export.service.js";
import { parseInput } from "../validators/parse-input.js";

function sendFile(req: Request, res: Response, { name, content }: exportService.ExportFile): void {
  const { userId } = getActor(req);
  // Who took data out of the system is worth knowing later.
  req.log.info({ userId, file: name }, "List exported");
  // The file belongs to this person, so no cache on the way may keep it.
  res.attachment(name).set("Cache-Control", "private, no-store").type("text/csv").send(content);
}

export async function tasks(req: Request, res: Response): Promise<void> {
  sendFile(req, res, await exportService.exportTasks(getActor(req), parseInput(listTasksQuerySchema, req.query)));
}

export async function projects(req: Request, res: Response): Promise<void> {
  sendFile(req, res, await exportService.exportProjects(getActor(req), parseInput(listProjectsQuerySchema, req.query)));
}

export async function people(req: Request, res: Response): Promise<void> {
  sendFile(req, res, await exportService.exportPeople(getActor(req), parseInput(listUsersQuerySchema, req.query)));
}

export async function time(req: Request, res: Response): Promise<void> {
  sendFile(req, res, await exportService.exportTime(getActor(req), parseInput(timeReportQuerySchema, req.query)));
}
