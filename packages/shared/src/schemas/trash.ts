// How long deleted tasks are kept, and the word that confirms a permanent deletion.

import { z } from "zod";

import { personSchema } from "./projects.js";

/** How many days a company can keep deleted tasks. A check constraint in the database allows the same values. */
export const TRASH_RETENTION_DAYS = [15, 30] as const;
/** What has to be typed before a task is deleted for good. */
export const PURGE_CONFIRMATION = "DELETE";

export const trashRetentionSchema = z.literal(TRASH_RETENTION_DAYS);

export const trashPolicySchema = z.object({
  retentionDays: trashRetentionSchema,
  /** For each choice, how many tasks have already been in the trash for longer. */
  options: z.array(z.object({ days: trashRetentionSchema, expiredTasks: z.number() })),
  /** Null until someone changes the policy for the first time. */
  changedBy: personSchema.nullable(),
  changedAt: z.iso.datetime().nullable(),
});

export const updateTrashPolicyInputSchema = z.strictObject({ retentionDays: trashRetentionSchema });
export const purgeTaskInputSchema = z.strictObject({
  confirmation: z.literal(PURGE_CONFIRMATION, `Type ${PURGE_CONFIRMATION} to confirm`),
});

export type TrashRetentionDays = z.infer<typeof trashRetentionSchema>;
export type TrashPolicy = z.infer<typeof trashPolicySchema>;
export type UpdateTrashPolicyInput = z.infer<typeof updateTrashPolicyInputSchema>;
export type PurgeTaskInput = z.infer<typeof purgeTaskInputSchema>;
