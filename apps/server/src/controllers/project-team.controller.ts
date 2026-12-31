// Members of a project.

import {
  addProjectMemberInputSchema,
  type ApiSuccessResponse,
  idSchema,
  type ProjectMember,
  updateProjectMemberInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as membersService from "../services/project-members.service.js";
import { parseInput } from "../validators/parse-input.js";

type TeamResponse = Response<ApiSuccessResponse<ProjectMember[]>>;

const projectIdOf = (req: Request) => parseInput(idSchema, req.params.projectId);
const userIdOf = (req: Request) => parseInput(idSchema, req.params.userId);

export async function listMembers(req: Request, res: TeamResponse): Promise<void> {
  res.json({ data: await membersService.listProjectMembers(getActor(req), projectIdOf(req)) });
}

/** Adding and updating answer with the whole team, which is what the screen shows next. */
export async function addMember(req: Request, res: TeamResponse): Promise<void> {
  const input = parseInput(addProjectMemberInputSchema, req.body);
  res.status(201).json({ data: await membersService.addProjectMember(getActor(req), projectIdOf(req), input) });
}

export async function updateMember(req: Request, res: TeamResponse): Promise<void> {
  const input = parseInput(updateProjectMemberInputSchema, req.body);
  res.json({ data: await membersService.updateProjectMember(getActor(req), projectIdOf(req), userIdOf(req), input) });
}

export async function removeMember(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await membersService.removeProjectMember(getActor(req), projectIdOf(req), userIdOf(req));
  res.json({ data: null });
}
