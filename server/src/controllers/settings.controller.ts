// The company's settings.

import {
  type ApiSuccessResponse,
  type CompanySettings,
  type TrashPolicy,
  updateCompanySettingsInputSchema,
  updateTrashPolicyInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as organizationService from "../services/organization.service.js";
import * as trashService from "../services/trash.service.js";
import { parseInput } from "../validators/parse-input.js";

/** There is no route for reading them: everyone gets them with their own account. */
export async function updateCompany(req: Request, res: Response<ApiSuccessResponse<CompanySettings>>): Promise<void> {
  const actor = getActor(req);
  const input = parseInput(updateCompanySettingsInputSchema, req.body);
  res.json({ data: await organizationService.updateCompany(actor, input) });
  req.log.info({ userId: actor.userId, organizationId: actor.organizationId }, "Company settings changed");
}

export async function getTrashPolicy(req: Request, res: Response<ApiSuccessResponse<TrashPolicy>>): Promise<void> {
  res.json({ data: await trashService.getTrashPolicy(getActor(req)) });
}

export async function updateTrashPolicy(req: Request, res: Response<ApiSuccessResponse<TrashPolicy>>): Promise<void> {
  const input = parseInput(updateTrashPolicyInputSchema, req.body);
  res.json({ data: await trashService.updateTrashPolicy(getActor(req), input) });
}
