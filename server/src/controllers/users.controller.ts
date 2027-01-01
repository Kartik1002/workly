// Employees, their pictures, and roles.

import {
  type ApiSuccessResponse,
  createUserInputSchema,
  idSchema,
  listUsersQuerySchema,
  type Role,
  updateRolePermissionsInputSchema,
  updateUserInputSchema,
  type UserDetails,
  type UserPage,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as avatarsService from "../services/avatars.service.js";
import * as rolesService from "../services/roles.service.js";
import * as usersService from "../services/users.service.js";
import { parseInput } from "../validators/parse-input.js";

const AVATAR_CACHE_SECONDS = 24 * 60 * 60;

export async function listUsers(req: Request, res: Response<ApiSuccessResponse<UserPage>>): Promise<void> {
  res.json({ data: await usersService.listUsers(getActor(req), parseInput(listUsersQuerySchema, req.query)) });
}

export async function getUser(req: Request, res: Response<ApiSuccessResponse<UserDetails>>): Promise<void> {
  res.json({ data: await usersService.getUser(getActor(req), parseInput(idSchema, req.params.userId)) });
}

export async function createUser(req: Request, res: Response<ApiSuccessResponse<UserDetails>>): Promise<void> {
  const actor = getActor(req);
  const user = await usersService.createUser(actor, parseInput(createUserInputSchema, req.body));
  req.log.info({ userId: user.id, by: actor.userId }, "User created");
  res.status(201).json({ data: user });
}

export async function updateUser(req: Request, res: Response<ApiSuccessResponse<UserDetails>>): Promise<void> {
  const actor = getActor(req);
  const input = parseInput(updateUserInputSchema, req.body);
  const user = await usersService.updateUser(actor, parseInput(idSchema, req.params.userId), input);
  req.log.info({ userId: user.id, by: actor.userId, changed: Object.keys(input) }, "User updated");
  res.json({ data: user });
}

export async function getAvatar(req: Request, res: Response<Buffer>): Promise<void> {
  const { mimeType, data } = await avatarsService.getAvatar(getActor(req), parseInput(idSchema, req.params.userId));
  // Replaces two defaults: `no-store`, and Helmet's `same-origin`, which would stop the frontend from showing it.
  res.set("Cache-Control", `private, max-age=${AVATAR_CACHE_SECONDS}`);
  res.set("Cross-Origin-Resource-Policy", "same-site");
  res.type(mimeType).send(Buffer.from(data));
}

/** The route's body parser leaves `body` empty unless the request states a picture type. */
export async function saveAvatar(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const userId = parseInput(idSchema, req.params.userId);
  const body: unknown = req.body;
  await avatarsService.saveAvatar(actor, userId, new Uint8Array(Buffer.isBuffer(body) ? body : []));
  req.log.info({ userId, by: actor.userId }, "Profile picture saved");
  res.json({ data: null });
}

export async function deleteAvatar(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const userId = parseInput(idSchema, req.params.userId);
  await avatarsService.deleteAvatar(actor, userId);
  req.log.info({ userId, by: actor.userId }, "Profile picture removed");
  res.json({ data: null });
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
