// The report dashboard and the personal dashboard.

import {
  type ApiSuccessResponse,
  type PersonalDashboard,
  personalDashboardQuerySchema,
  type ReportDashboard,
  reportDashboardQuerySchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as dashboardService from "../services/dashboard.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function getReports(req: Request, res: Response<ApiSuccessResponse<ReportDashboard>>): Promise<void> {
  res.json({ data: await dashboardService.getReportDashboard(getActor(req), parseInput(reportDashboardQuerySchema, req.query)) });
}

export async function getPersonal(req: Request, res: Response<ApiSuccessResponse<PersonalDashboard>>): Promise<void> {
  res.json({ data: await dashboardService.getPersonalDashboard(getActor(req), parseInput(personalDashboardQuerySchema, req.query)) });
}
