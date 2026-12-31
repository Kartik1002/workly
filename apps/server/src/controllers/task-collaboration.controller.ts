// Comments and attachments of a task.

import {
  type ApiSuccessResponse,
  type Attachment,
  type AttachmentLink,
  type Comment,
  commentInputSchema,
  type CommentPage,
  idSchema,
  pageQuerySchema,
  uploadQuerySchema,
} from "@workly/shared";
import type { Request, Response } from "express";

import { getActor } from "../middlewares/authenticate.js";
import * as attachmentsService from "../services/attachments.service.js";
import * as commentsService from "../services/comments.service.js";
import { parseInput } from "../validators/parse-input.js";

const taskIdOf = (req: Request) => parseInput(idSchema, req.params.taskId);
const commentIdOf = (req: Request) => parseInput(idSchema, req.params.commentId);
const attachmentIdOf = (req: Request) => parseInput(idSchema, req.params.attachmentId);

export async function listComments(req: Request, res: Response<ApiSuccessResponse<CommentPage>>): Promise<void> {
  res.json({ data: await commentsService.listComments(getActor(req), taskIdOf(req), parseInput(pageQuerySchema, req.query)) });
}

export async function addComment(req: Request, res: Response<ApiSuccessResponse<Comment>>): Promise<void> {
  const input = parseInput(commentInputSchema, req.body);
  res.status(201).json({ data: await commentsService.addComment(getActor(req), taskIdOf(req), input) });
}

export async function updateComment(req: Request, res: Response<ApiSuccessResponse<Comment>>): Promise<void> {
  const input = parseInput(commentInputSchema, req.body);
  res.json({ data: await commentsService.updateComment(getActor(req), taskIdOf(req), commentIdOf(req), input) });
}

export async function deleteComment(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  await commentsService.deleteComment(getActor(req), taskIdOf(req), commentIdOf(req));
  res.json({ data: null });
}

export async function listAttachments(req: Request, res: Response<ApiSuccessResponse<Attachment[]>>): Promise<void> {
  res.json({ data: await attachmentsService.listAttachments(getActor(req), taskIdOf(req)) });
}

/** The route's body parser leaves `body` empty unless the request is sent as a file. */
export async function addAttachment(req: Request, res: Response<ApiSuccessResponse<Attachment>>): Promise<void> {
  const actor = getActor(req);
  const { fileName } = parseInput(uploadQuerySchema, req.query);
  const body: unknown = req.body;
  const data = Buffer.isBuffer(body) ? body : Buffer.alloc(0);
  const attachment = await attachmentsService.addAttachment(actor, taskIdOf(req), fileName, data);
  req.log.info({ attachmentId: attachment.id, sizeBytes: attachment.sizeBytes, by: actor.userId }, "File uploaded");
  res.status(201).json({ data: attachment });
}

export async function getAttachmentLink(req: Request, res: Response<ApiSuccessResponse<AttachmentLink>>): Promise<void> {
  res.json({ data: await attachmentsService.getAttachmentLink(getActor(req), taskIdOf(req), attachmentIdOf(req)) });
}

export async function deleteAttachment(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const attachmentId = attachmentIdOf(req);
  await attachmentsService.deleteAttachment(actor, taskIdOf(req), attachmentId);
  req.log.info({ attachmentId, by: actor.userId }, "File deleted");
  res.json({ data: null });
}
