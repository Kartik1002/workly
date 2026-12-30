import {
  type ApiSuccessResponse,
  createProjectInputSchema,
  type DeadlineChangePage,
  idSchema,
  listProjectsQuerySchema,
  listProjectTasksQuerySchema,
  pageQuerySchema,
  type ProjectActivityPage,
  type ProjectDeadline,
  type ProjectDetails,
  type ProjectPage,
  type ProjectTaskPage,
  updateProjectInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as feedService from "../services/project-feed.service.js";
import * as projectsService from "../services/projects.service.js";
import { parseInput } from "../validators/parse-input.js";

const projectIdOf = (req: Request) => parseInput(idSchema, req.params.projectId);

export async function listProjects(req: Request, res: Response<ApiSuccessResponse<ProjectPage>>): Promise<void> {
  res.json({ data: await projectsService.listProjects(getActor(req), parseInput(listProjectsQuerySchema, req.query)) });
}

export async function getProject(req: Request, res: Response<ApiSuccessResponse<ProjectDetails>>): Promise<void> {
  res.json({ data: await projectsService.getProject(getActor(req), projectIdOf(req)) });
}

export async function createProject(req: Request, res: Response<ApiSuccessResponse<ProjectDetails>>): Promise<void> {
  const project = await projectsService.createProject(getActor(req), parseInput(createProjectInputSchema, req.body));
  res.status(201).json({ data: project });
}

export async function updateProject(req: Request, res: Response<ApiSuccessResponse<ProjectDetails>>): Promise<void> {
  const input = parseInput(updateProjectInputSchema, req.body);
  res.json({ data: await projectsService.updateProject(getActor(req), projectIdOf(req), input) });
}

export async function listTasks(req: Request, res: Response<ApiSuccessResponse<ProjectTaskPage>>): Promise<void> {
  const query = parseInput(listProjectTasksQuerySchema, req.query);
  res.json({ data: await feedService.listProjectTasks(getActor(req), projectIdOf(req), query) });
}

export async function listDeadlines(req: Request, res: Response<ApiSuccessResponse<ProjectDeadline[]>>): Promise<void> {
  res.json({ data: await feedService.listProjectDeadlines(getActor(req), projectIdOf(req)) });
}

export async function listDeadlineChanges(req: Request, res: Response<ApiSuccessResponse<DeadlineChangePage>>): Promise<void> {
  const query = parseInput(pageQuerySchema, req.query);
  res.json({ data: await feedService.listDeadlineChanges(getActor(req), projectIdOf(req), query) });
}

export async function listActivity(req: Request, res: Response<ApiSuccessResponse<ProjectActivityPage>>): Promise<void> {
  const query = parseInput(pageQuerySchema, req.query);
  res.json({ data: await feedService.listProjectActivity(getActor(req), projectIdOf(req), query) });
}
