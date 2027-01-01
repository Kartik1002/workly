// Tasks, subtasks, the board and the trash.

import {
  addBlockerInputSchema,
  type ApiSuccessResponse,
  createSubtaskInputSchema,
  createTaskInputSchema,
  type DeletedTaskPage,
  idSchema,
  listTasksQuerySchema,
  pageQuerySchema,
  type ProjectActivityPage,
  purgeTaskInputSchema,
  type TaskBoard,
  taskBoardQuerySchema,
  type TaskDetails,
  type TaskPage,
  updateSubtaskInputSchema,
  updateTaskInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import { listTaskActivity } from "../services/project-feed.service.js";
import * as subtasksService from "../services/subtasks.service.js";
import * as dependenciesService from "../services/task-dependencies.service.js";
import * as queryService from "../services/task-query.service.js";
import * as tasksService from "../services/tasks.service.js";
import * as trashService from "../services/trash.service.js";
import { parseInput } from "../validators/parse-input.js";

const taskIdOf = (req: Request) => parseInput(idSchema, req.params.taskId);
const subtaskIdOf = (req: Request) => parseInput(idSchema, req.params.subtaskId);

export async function listTasks(req: Request, res: Response<ApiSuccessResponse<TaskPage>>): Promise<void> {
  res.json({ data: await queryService.listTasks(getActor(req), parseInput(listTasksQuerySchema, req.query)) });
}

export async function getBoard(req: Request, res: Response<ApiSuccessResponse<TaskBoard>>): Promise<void> {
  res.json({ data: await queryService.getTaskBoard(getActor(req), parseInput(taskBoardQuerySchema, req.query)) });
}

export async function listDeletedTasks(req: Request, res: Response<ApiSuccessResponse<DeletedTaskPage>>): Promise<void> {
  res.json({ data: await trashService.listDeletedTasks(getActor(req), parseInput(pageQuerySchema, req.query)) });
}

export async function getTask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  res.json({ data: await queryService.getTask(getActor(req), taskIdOf(req)) });
}

export async function createTask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const input = parseInput(createTaskInputSchema, req.body);
  res.status(201).json({ data: await tasksService.createTask(getActor(req), input) });
}

export async function updateTask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const input = parseInput(updateTaskInputSchema, req.body);
  res.json({ data: await tasksService.updateTask(getActor(req), taskIdOf(req), input) });
}

export async function deleteTask(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await tasksService.deleteTask(getActor(req), taskIdOf(req));
  res.json({ data: null });
}

export async function restoreTask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  res.json({ data: await tasksService.restoreTask(getActor(req), taskIdOf(req)) });
}

export async function purgeTask(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  parseInput(purgeTaskInputSchema, req.body);
  await trashService.purgeTask(getActor(req), taskIdOf(req));
  res.json({ data: null });
}

export async function listActivity(req: Request, res: Response<ApiSuccessResponse<ProjectActivityPage>>): Promise<void> {
  res.json({ data: await listTaskActivity(getActor(req), taskIdOf(req), parseInput(pageQuerySchema, req.query)) });
}

export async function createSubtask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const input = parseInput(createSubtaskInputSchema, req.body);
  res.status(201).json({ data: await subtasksService.createSubtask(getActor(req), taskIdOf(req), input) });
}

export async function updateSubtask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const input = parseInput(updateSubtaskInputSchema, req.body);
  res.json({ data: await subtasksService.updateSubtask(getActor(req), taskIdOf(req), subtaskIdOf(req), input) });
}

export async function deleteSubtask(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  res.json({ data: await subtasksService.deleteSubtask(getActor(req), taskIdOf(req), subtaskIdOf(req)) });
}

export async function addBlocker(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const { blockerId } = parseInput(addBlockerInputSchema, req.body);
  res.status(201).json({ data: await dependenciesService.addBlocker(getActor(req), taskIdOf(req), blockerId) });
}

export async function removeBlocker(req: Request, res: Response<ApiSuccessResponse<TaskDetails>>): Promise<void> {
  const blockerId = parseInput(idSchema, req.params.blockerId);
  res.json({ data: await dependenciesService.removeBlocker(getActor(req), taskIdOf(req), blockerId) });
}
