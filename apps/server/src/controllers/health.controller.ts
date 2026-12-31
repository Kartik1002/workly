// Health checks for the hosting platform.

import type { ApiSuccessResponse, Health, Readiness } from "@workly/shared";
import type { Request, Response } from "express";

import * as healthService from "../services/health.service.js";

export function health(_req: Request, res: Response<ApiSuccessResponse<Health>>): void {
  res.json({ data: healthService.getHealth() });
}

export async function readiness(_req: Request, res: Response<ApiSuccessResponse<Readiness>>): Promise<void> {
  res.json({ data: await healthService.getReadiness() });
}
