// Removes files from storage reliably: first noted in the database, then deleted, and tried again after a failure.

import { type Db, prisma } from "../database/prisma.js";
import { logger } from "../utils/logger.js";
import { removeFile } from "./storage.service.js";

/**
 * Removing files from object storage. The storage cannot take part in a database transaction, so a transaction only
 * notes which files must go. They are removed after it was saved, and again later if that failed.
 */

const BATCH_SIZE = 20;

/** Call it in the transaction that deletes the attachments. */
export async function queueFileDeletions(db: Db, storageKeys: string[]): Promise<void> {
  await db.fileDeletion.createMany({ data: storageKeys.map((storageKey) => ({ storageKey })), skipDuplicates: true });
}

async function removeQueuedFile(storageKey: string): Promise<boolean> {
  try {
    // A file that an attachment still uses is kept, whatever put it in the queue.
    const isInUse = (await prisma.attachment.count({ where: { storageKey } })) > 0;
    if (!isInUse) await removeFile(storageKey);
    await prisma.fileDeletion.deleteMany({ where: { storageKey } });
    return !isInUse;
  } catch (error) {
    logger.error({ err: error, storageKey }, "A stored file could not be removed. The next clean-up tries again");
    return false;
  }
}

/** Never throws for a single file. Without keys, it works through the whole queue. Returns how many files were removed. */
export async function removeQueuedFiles(storageKeys?: string[]): Promise<number> {
  let removed = 0;
  let last = "";
  for (;;) {
    const files = await prisma.fileDeletion.findMany({
      where: { storageKey: { gt: last, ...(storageKeys ? { in: storageKeys } : {}) } },
      orderBy: { storageKey: "asc" },
      take: BATCH_SIZE,
    });
    const results = await Promise.all(files.map((file) => removeQueuedFile(file.storageKey)));
    removed += results.filter(Boolean).length;
    last = files.at(-1)?.storageKey ?? last;
    if (files.length < BATCH_SIZE) return removed;
  }
}
