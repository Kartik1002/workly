// Comments with mentions.

import type { Comment, CommentInput, CommentPage, PageQuery } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { canDeleteComment, canEditComment } from "../policies/collaboration-policy.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { authorizeTask, forbidden, notFound } from "./authorization.service.js";
import { assertDemoDeletionAllowed } from "./demo-limits.service.js";
import { recordActivity } from "./project-change.service.js";
import { notifyMentioned } from "./task-notifications.service.js";
import { changeTask } from "./tasks.service.js";

const COMMENT_FIELDS = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  author: { select: PERSON_FIELDS },
  mentions: { select: { user: { select: { id: true, name: true } } } },
  task: { select: { project: { select: { archivedAt: true } } } },
} satisfies Prisma.CommentSelect;

function toComment(actor: Actor, comment: Prisma.CommentGetPayload<{ select: typeof COMMENT_FIELDS }>): Comment {
  const { id, body, createdAt, updatedAt, author, mentions, task } = comment;
  const isAuthor = author.id === actor.userId;
  const isOpen = task.project.archivedAt === null;
  return {
    id,
    body,
    author: toPerson(actor, author),
    mentions: mentions.map(({ user }) => user),
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    canEdit: isOpen && !actor.isDemo && canEditComment(actor.permissions, isAuthor),
    canDelete: isOpen && canDeleteComment(actor.permissions, isAuthor),
  };
}

/** Newest first. */
export async function listComments(actor: Actor, taskId: string, { page, pageSize }: PageQuery): Promise<CommentPage> {
  await authorizeTask(actor, taskId);
  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      relationLoadStrategy: "join",
      where: { taskId },
      select: COMMENT_FIELDS,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.comment.count({ where: { taskId } }),
  ]);
  return { items: comments.map((comment) => toComment(actor, comment)), total, page, pageSize };
}

/**
 * The people a comment really mentions: active members of the project whose "@name" is in the text. Someone mentioned
 * before stays mentioned after leaving, so that old comments can still be edited.
 */
async function resolveMentions(tx: Db, projectId: string, { body, mentionIds }: CommentInput, before: string[] = []): Promise<string[]> {
  const members = await tx.projectMember.findMany({
    where: { projectId, userId: { in: mentionIds } },
    select: { userId: true, leftAt: true, user: { select: { name: true, deactivatedAt: true } } },
  });
  const known = new Map(members.map((member) => [member.userId, member]));
  return mentionIds.filter((id) => {
    const member = known.get(id);
    const isAvailable = member && !member.leftAt && !member.user.deactivatedAt;
    if (!member || (!isAvailable && !before.includes(id))) throw invalidField("mentionIds", "Mention only active members of this project");
    return body.includes(`@${member.user.name}`);
  });
}

async function getComment(actor: Actor, id: string): Promise<Comment> {
  return toComment(actor, await prisma.comment.findUniqueOrThrow({ relationLoadStrategy: "join", where: { id }, select: COMMENT_FIELDS }));
}

export async function addComment(actor: Actor, taskId: string, input: CommentInput): Promise<Comment> {
  let id = "";
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, "COMMENT", tx);
    const mentioned = await resolveMentions(tx, projectId, input);
    // The same moment in both columns: a later `updatedAt` means that the comment was edited.
    const now = new Date();
    const comment = await tx.comment.create({
      data: { taskId, authorId: actor.userId, body: input.body, createdAt: now, updatedAt: now },
      select: { id: true },
    });
    id = comment.id;
    await tx.commentMention.createMany({ data: mentioned.map((userId) => ({ commentId: id, userId })) });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "COMMENTED" }]);
    await notifyMentioned(tx, actor, taskId, mentioned);
  });
  return getComment(actor, id);
}

async function findComment(tx: Db, taskId: string, id: string) {
  const comment = await tx.comment.findFirst({
    where: { id, taskId },
    select: { body: true, authorId: true, author: { select: { name: true } }, mentions: { select: { userId: true } } },
  });
  if (!comment) throw notFound("Comment");
  return comment;
}

export async function updateComment(actor: Actor, taskId: string, id: string, input: CommentInput): Promise<Comment> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, undefined, tx);
    const comment = await findComment(tx, taskId, id);
    if (!canEditComment(actor.permissions, comment.authorId === actor.userId)) throw forbidden("You can only edit your own comments.");

    const before = comment.mentions.map((mention) => mention.userId);
    const mentioned = await resolveMentions(tx, projectId, input, before);
    await tx.commentMention.deleteMany({ where: { commentId: id, userId: { notIn: mentioned } } });
    await tx.commentMention.createMany({ data: mentioned.map((userId) => ({ commentId: id, userId })), skipDuplicates: true });
    if (input.body !== comment.body) await tx.comment.update({ where: { id }, data: { body: input.body } });
    await notifyMentioned(tx, actor, taskId, mentioned.filter((userId) => !before.includes(userId)));
  });
  return getComment(actor, id);
}

/** Removes the text for good. The activity keeps who deleted it and, for someone else's comment, whose it was. */
export async function deleteComment(actor: Actor, taskId: string, id: string): Promise<void> {
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, undefined, tx);
    const comment = await findComment(tx, taskId, id);
    const isAuthor = comment.authorId === actor.userId;
    if (!canDeleteComment(actor.permissions, isAuthor)) throw forbidden("You can only delete your own comments.");
    await assertDemoDeletionAllowed(tx, actor, "COMMENT_DELETED");
    await tx.comment.delete({ where: { id } });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "COMMENT_DELETED", detail: isAuthor ? null : comment.author.name }]);
  });
}
