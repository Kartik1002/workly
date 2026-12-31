// Inviting people, and joining through an invitation.

import {
  acceptInvitationInputSchema,
  type ApiSuccessResponse,
  type CreatedInvitation,
  createInvitationInputSchema,
  idSchema,
  type Invitation,
  type InvitationPreview,
  invitationTokenInputSchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import { notFound } from "../services/authorization.service.js";
import * as invitationsService from "../services/invitations.service.js";
import { hashPassword } from "../services/password.service.js";
import { emailInUse } from "../services/users.service.js";
import { isUniqueViolation } from "../utils/prisma-errors.js";
import { startSession } from "../utils/sign-in.js";
import { parseInput } from "../validators/parse-input.js";

export async function listInvitations(req: Request, res: Response<ApiSuccessResponse<Invitation[]>>): Promise<void> {
  res.json({ data: await invitationsService.listInvitations(getActor(req)) });
}

export async function createInvitation(req: Request, res: Response<ApiSuccessResponse<CreatedInvitation>>): Promise<void> {
  const actor = getActor(req);
  const created = await invitationsService.createInvitation(actor, parseInput(createInvitationInputSchema, req.body));
  req.log.info({ invitationId: created.invitation.id, by: actor.userId }, "Invitation created");
  res.status(201).json({ data: created });
}

export async function revokeInvitation(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const invitationId = parseInput(idSchema, req.params.invitationId);
  await invitationsService.revokeInvitation(actor, invitationId);
  req.log.info({ invitationId, by: actor.userId }, "Invitation revoked");
  res.json({ data: null });
}

/** A POST although it only reads: the token would otherwise be part of the address, and so of the logs. */
export async function previewInvitation(req: Request, res: Response<ApiSuccessResponse<InvitationPreview>>): Promise<void> {
  const { token } = parseInput(invitationTokenInputSchema, req.body);
  res.json({ data: await invitationsService.previewInvitation(token) });
}

/** For people who prefer a password, or whose Google or GitHub account has another email. */
export async function acceptInvitation(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const { token, password } = parseInput(acceptInvitationInputSchema, req.body);
  // Before hashing, which is slow on purpose and must not be free for strangers to trigger.
  if (!(await invitationsService.findInvitation(token))) throw notFound("Invitation");
  let userId: string | null;
  try {
    userId = await invitationsService.acceptInvitation(token, await hashPassword(password));
  } catch (error) {
    throw isUniqueViolation(error) ? emailInUse(error) : error;
  }
  if (!userId) throw notFound("Invitation");
  await startSession(req, res, userId);
  req.log.info({ userId, method: "password", isNew: true }, "Signed in");
  res.status(201).json({ data: null });
}
