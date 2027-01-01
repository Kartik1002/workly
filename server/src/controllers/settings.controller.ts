// The company's settings.

import { type ApiSuccessResponse, type TrashPolicy, updateTrashPolicyInputSchema } from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as trashService from "../services/trash.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function getTrashPolicy(req: Request, res: Response<ApiSuccessResponse<TrashPolicy>>): Promise<void> {
  res.json({ data: await trashService.getTrashPolicy(getActor(req)) });
}

export async function updateTrashPolicy(req: Request, res: Response<ApiSuccessResponse<TrashPolicy>>): Promise<void> {
  const input = parseInput(updateTrashPolicyInputSchema, req.body);
  res.json({ data: await trashService.updateTrashPolicy(getActor(req), input) });
}
