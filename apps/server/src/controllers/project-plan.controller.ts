// Milestones and deliverables of a project.

import {
  type ApiSuccessResponse,
  createFeatureInputSchema,
  createMilestoneInputSchema,
  type Feature,
  idSchema,
  type Milestone,
  updateFeatureInputSchema,
  updateMilestoneInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as planService from "../services/project-plan.service.js";
import { parseInput } from "../validators/parse-input.js";

const projectIdOf = (req: Request) => parseInput(idSchema, req.params.projectId);
const milestoneIdOf = (req: Request) => parseInput(idSchema, req.params.milestoneId);
const featureIdOf = (req: Request) => parseInput(idSchema, req.params.featureId);

export async function listMilestones(req: Request, res: Response<ApiSuccessResponse<Milestone[]>>): Promise<void> {
  res.json({ data: await planService.listMilestones(getActor(req), projectIdOf(req)) });
}

export async function createMilestone(req: Request, res: Response<ApiSuccessResponse<Milestone>>): Promise<void> {
  const input = parseInput(createMilestoneInputSchema, req.body);
  res.status(201).json({ data: await planService.createMilestone(getActor(req), projectIdOf(req), input) });
}

export async function updateMilestone(req: Request, res: Response<ApiSuccessResponse<Milestone>>): Promise<void> {
  const input = parseInput(updateMilestoneInputSchema, req.body);
  res.json({ data: await planService.updateMilestone(getActor(req), projectIdOf(req), milestoneIdOf(req), input) });
}

export async function deleteMilestone(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await planService.deleteMilestone(getActor(req), projectIdOf(req), milestoneIdOf(req));
  res.json({ data: null });
}

export async function listFeatures(req: Request, res: Response<ApiSuccessResponse<Feature[]>>): Promise<void> {
  res.json({ data: await planService.listFeatures(getActor(req), projectIdOf(req)) });
}

export async function createFeature(req: Request, res: Response<ApiSuccessResponse<Feature>>): Promise<void> {
  const input = parseInput(createFeatureInputSchema, req.body);
  res.status(201).json({ data: await planService.createFeature(getActor(req), projectIdOf(req), input) });
}

export async function updateFeature(req: Request, res: Response<ApiSuccessResponse<Feature>>): Promise<void> {
  const input = parseInput(updateFeatureInputSchema, req.body);
  res.json({ data: await planService.updateFeature(getActor(req), projectIdOf(req), featureIdOf(req), input) });
}

export async function deleteFeature(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await planService.deleteFeature(getActor(req), projectIdOf(req), featureIdOf(req));
  res.json({ data: null });
}
