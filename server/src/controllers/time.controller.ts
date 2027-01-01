// Time entries of a task, and the time report.

import {
  type ApiSuccessResponse,
  idSchema,
  logTimeInputSchema,
  pageQuerySchema,
  type TimeByTaskPage,
  timeByTaskQuerySchema,
  type TimeEntry,
  type TimeEntryPage,
  type TimeReport,
  timeReportQuerySchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as timeService from "../services/time.service.js";
import { parseInput } from "../validators/parse-input.js";

const taskIdOf = (req: Request) => parseInput(idSchema, req.params.taskId);

export async function listTaskTime(req: Request, res: Response<ApiSuccessResponse<TimeEntryPage>>): Promise<void> {
  res.json({ data: await timeService.listTaskTime(getActor(req), taskIdOf(req), parseInput(pageQuerySchema, req.query)) });
}

export async function logTime(req: Request, res: Response<ApiSuccessResponse<TimeEntry>>): Promise<void> {
  const input = parseInput(logTimeInputSchema, req.body);
  res.status(201).json({ data: await timeService.logTime(getActor(req), taskIdOf(req), input) });
}

export async function deleteEntry(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await timeService.deleteTimeEntry(getActor(req), taskIdOf(req), parseInput(idSchema, req.params.timeEntryId));
  res.json({ data: null });
}

export async function getReport(req: Request, res: Response<ApiSuccessResponse<TimeReport>>): Promise<void> {
  res.json({ data: await timeService.getTimeReport(getActor(req), parseInput(timeReportQuerySchema, req.query)) });
}

export async function listByTask(req: Request, res: Response<ApiSuccessResponse<TimeByTaskPage>>): Promise<void> {
  res.json({ data: await timeService.listTimeByTask(getActor(req), parseInput(timeByTaskQuerySchema, req.query)) });
}
