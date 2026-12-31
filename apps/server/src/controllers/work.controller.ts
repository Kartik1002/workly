// Workload and allocations.

import {
  type AllocationPage,
  type ApiSuccessResponse,
  idSchema,
  listAllocationsQuerySchema,
  type UserWork,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as workService from "../services/work.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function userWork(req: Request, res: Response<ApiSuccessResponse<UserWork>>): Promise<void> {
  res.json({ data: await workService.getUserWork(getActor(req), parseInput(idSchema, req.params.userId)) });
}

/** For both `/allocations` and `/users/:userId/allocations`. */
export async function listAllocations(req: Request, res: Response<ApiSuccessResponse<AllocationPage>>): Promise<void> {
  const { userId } = req.params;
  const query = parseInput(listAllocationsQuerySchema, req.query);
  const onlyUser = userId === undefined ? undefined : parseInput(idSchema, userId);
  res.json({ data: await workService.listAllocations(getActor(req), query, onlyUser) });
}
