// Skills and departments.

import {
  type ApiSuccessResponse,
  departmentInputSchema,
  idSchema,
  type NamedItem,
  type Skill,
  skillInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as skillsService from "../services/skills.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function listSkills(req: Request, res: Response<ApiSuccessResponse<Skill[]>>): Promise<void> {
  res.json({ data: await skillsService.listSkills(getActor(req)) });
}

export async function createSkill(req: Request, res: Response<ApiSuccessResponse<Skill>>): Promise<void> {
  const actor = getActor(req);
  const skill = await skillsService.createSkill(actor, parseInput(skillInputSchema, req.body));
  req.log.info({ skillId: skill.id, by: actor.userId }, "Skill created");
  res.status(201).json({ data: skill });
}

export async function renameSkill(req: Request, res: Response<ApiSuccessResponse<Skill>>): Promise<void> {
  const actor = getActor(req);
  const skillId = parseInput(idSchema, req.params.skillId);
  const skill = await skillsService.renameSkill(actor, skillId, parseInput(skillInputSchema, req.body));
  req.log.info({ skillId, by: actor.userId }, "Skill renamed");
  res.json({ data: skill });
}

export async function deleteSkill(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const skillId = parseInput(idSchema, req.params.skillId);
  await skillsService.deleteSkill(actor, skillId);
  req.log.info({ skillId, by: actor.userId }, "Skill deleted");
  res.json({ data: null });
}

export async function listDepartments(req: Request, res: Response<ApiSuccessResponse<NamedItem[]>>): Promise<void> {
  res.json({ data: await skillsService.listDepartments(getActor(req)) });
}

export async function createDepartment(req: Request, res: Response<ApiSuccessResponse<NamedItem>>): Promise<void> {
  const actor = getActor(req);
  const department = await skillsService.createDepartment(actor, parseInput(departmentInputSchema, req.body));
  req.log.info({ departmentId: department.id, by: actor.userId }, "Department created");
  res.status(201).json({ data: department });
}
