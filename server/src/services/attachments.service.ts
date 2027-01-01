// Files of a task: rules and rows here, the bytes in storage.service.ts.

import { randomUUID } from "node:crypto";

import { type Attachment, MAX_ATTACHMENTS } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { canDeleteAttachment } from "../policies/collaboration-policy.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { detectAttachmentType } from "../utils/file-type.js";
import { logger } from "../utils/logger.js";
import { PERSON_FIELDS, toPerson } from "../utils/person.js";
import { authorizeTask, forbidden, notFound } from "./authorization.service.js";
import { queueFileDeletions, removeQueuedFiles } from "./file-deletions.service.js";
import { conflict, recordActivity } from "./project-change.service.js";
import { createDownloadLink, storeFile } from "./storage.service.js";
import { changeTask } from "./tasks.service.js";

/**
 * The file is in object storage and its description in the database. They cannot change in one transaction, so the
 * order is chosen for the harmless failure: a file may be left without a row, but never a row without its file. Files
 * without a row are put in a queue, which the clean-up empties.
 */

const ATTACHMENT_FIELDS = {
  id: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
  uploadedBy: { select: PERSON_FIELDS },
  task: { select: { project: { select: { archivedAt: true } } } },
} satisfies Prisma.AttachmentSelect;

function toAttachment(actor: Actor, file: Prisma.AttachmentGetPayload<{ select: typeof ATTACHMENT_FIELDS }>): Attachment {
  const { uploadedBy, createdAt, task, ...details } = file;
  return {
    ...details,
    uploadedBy: toPerson(actor, uploadedBy),
    createdAt: createdAt.toISOString(),
    canDelete: !actor.isDemo && task.project.archivedAt === null && canDeleteAttachment(actor.permissions, uploadedBy.id === actor.userId),
  };
}

/** Newest first. Not split into pages, because a task has at most MAX_ATTACHMENTS. */
export async function listAttachments(actor: Actor, taskId: string): Promise<Attachment[]> {
  await authorizeTask(actor, taskId);
  const files = await prisma.attachment.findMany({
    relationLoadStrategy: "join",
    where: { taskId },
    select: ATTACHMENT_FIELDS,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return files.map((file) => toAttachment(actor, file));
}

/** For a file whose attachment could not be saved. Must not hide the reason for that. */
async function discardFile(storageKey: string): Promise<void> {
  try {
    await queueFileDeletions(prisma, [storageKey]);
    await removeQueuedFiles([storageKey]);
  } catch (error) {
    logger.error({ err: error, storageKey }, "A stored file without an attachment was left behind");
  }
}

async function assertRoom(taskId: string, db: Db): Promise<void> {
  if ((await db.attachment.count({ where: { taskId } })) >= MAX_ATTACHMENTS) {
    throw conflict(`A task can have at most ${MAX_ATTACHMENTS} attachments`);
  }
}

export async function addAttachment(actor: Actor, taskId: string, fileName: string, data: Buffer): Promise<Attachment> {
  // Checked before storing anything, and again in the transaction below.
  await authorizeTask(actor, taskId, "ATTACH");
  await assertRoom(taskId, prisma);
  if (data.length === 0) throw invalidField("file", "The file is empty");
  const mimeType = detectAttachmentType(fileName, data);
  if (!mimeType) throw invalidField("file", "This type of file is not accepted, or its contents do not match its name");

  // No name in the key: it can be personal, and storage logs show keys.
  const storageKey = `${actor.organizationId}/${taskId}/${randomUUID()}`;
  await storeFile(storageKey, data, mimeType);
  let id = "";
  try {
    await changeTask(actor, taskId, async (tx, projectId) => {
      await authorizeTask(actor, taskId, "ATTACH", tx);
      await assertRoom(taskId, tx);
      const file = await tx.attachment.create({
        data: { taskId, fileName, mimeType, sizeBytes: data.length, storageKey, uploadedById: actor.userId },
        select: { id: true },
      });
      id = file.id;
      await recordActivity(tx, actor, { projectId, taskId }, [{ action: "ATTACHMENT_ADDED", detail: fileName }]);
    });
  } catch (error) {
    await discardFile(storageKey);
    throw error;
  }
  return toAttachment(actor, await prisma.attachment.findUniqueOrThrow({ relationLoadStrategy: "join", where: { id }, select: ATTACHMENT_FIELDS }));
}

export async function getAttachmentLink(actor: Actor, taskId: string, id: string): Promise<{ url: string }> {
  await authorizeTask(actor, taskId);
  const file = await prisma.attachment.findFirst({
    where: { id, taskId },
    select: { storageKey: true, fileName: true, mimeType: true },
  });
  if (!file) throw notFound("Attachment");
  return { url: await createDownloadLink(file.storageKey, file.fileName, file.mimeType) };
}

export async function deleteAttachment(actor: Actor, taskId: string, id: string): Promise<void> {
  let storageKey = "";
  await changeTask(actor, taskId, async (tx, projectId) => {
    await authorizeTask(actor, taskId, undefined, tx);
    const file = await tx.attachment.findFirst({
      where: { id, taskId },
      select: { storageKey: true, fileName: true, uploadedById: true },
    });
    if (!file) throw notFound("Attachment");
    if (!canDeleteAttachment(actor.permissions, file.uploadedById === actor.userId)) {
      throw forbidden("You can only delete files that you uploaded.");
    }
    await tx.attachment.delete({ where: { id } });
    await recordActivity(tx, actor, { projectId, taskId }, [{ action: "ATTACHMENT_REMOVED", detail: file.fileName }]);
    await queueFileDeletions(tx, [file.storageKey]);
    storageKey = file.storageKey;
  });
  await removeQueuedFiles([storageKey]);
}
