import {
  type ApiSuccessResponse,
  createUserInputSchema,
  idSchema,
  listUsersQuerySchema,
  type Role,
  updateRolePermissionsInputSchema,
  updateUserInputSchema,
  type User,
  type UserPage,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as rolesService from "../services/roles.service.js";
import * as usersService from "../services/users.service.js";
import { parseInput } from "../validators/parse-input.js";

export async function listUsers(req: Request, res: Response<ApiSuccessResponse<UserPage>>): Promise<void> {
  res.json({ data: await usersService.listUsers(getActor(req), parseInput(listUsersQuerySchema, req.query)) });
}

export async function createUser(req: Request, res: Response<ApiSuccessResponse<User>>): Promise<void> {
  const actor = getActor(req);
  const user = await usersService.createUser(actor, parseInput(createUserInputSchema, req.body));
  req.log.info({ userId: user.id, by: actor.userId }, "User created");
  res.status(201).json({ data: user });
}

export async function updateUser(req: Request, res: Response<ApiSuccessResponse<User>>): Promise<void> {
  const actor = getActor(req);
  const input = parseInput(updateUserInputSchema, req.body);
  const user = await usersService.updateUser(actor, parseInput(idSchema, req.params.userId), input);
  req.log.info({ userId: user.id, by: actor.userId, changed: Object.keys(input) }, "User updated");
  res.json({ data: user });
}

export async function listRoles(req: Request, res: Response<ApiSuccessResponse<Role[]>>): Promise<void> {
  res.json({ data: await rolesService.listRoles(getActor(req)) });
}

export async function updateRolePermissions(req: Request, res: Response<ApiSuccessResponse<Role>>): Promise<void> {
  const actor = getActor(req);
  const { permissions } = parseInput(updateRolePermissionsInputSchema, req.body);
  const role = await rolesService.updateRolePermissions(actor, parseInput(idSchema, req.params.roleId), permissions);
  req.log.info({ roleId: role.id, by: actor.userId, permissions }, "Role permissions changed");
  res.json({ data: role });
}
