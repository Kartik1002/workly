// Comments and attachments.

import { z } from "zod";

import { pageOf } from "./pagination.js";
import { personSchema } from "./projects.js";
import { idSchema } from "./users.js";

export const COMMENT_MAX_LENGTH = 5000;

// ---------- Responses ----------

export const commentSchema = z.object({
  id: z.uuid(),
  author: personSchema,
  body: z.string(),
  /** People whose "@name" in the text refers to someone real. */
  mentions: z.array(z.object({ id: z.uuid(), name: z.string() })),
  createdAt: z.iso.datetime(),
  /** Later than `createdAt` once the text was edited. */
  updatedAt: z.iso.datetime(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
});

export const commentPageSchema = pageOf(commentSchema);

export const attachmentSchema = z.object({
  id: z.uuid(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  uploadedBy: personSchema,
  createdAt: z.iso.datetime(),
  canDelete: z.boolean(),
});

/** An address in the file storage that works for a short time. Request a new one for each download. */
export const attachmentLinkSchema = z.object({ url: z.url() });

// ---------- Input ----------

export const commentInputSchema = z.strictObject({
  body: z.string().trim().min(1, "Write a comment").max(COMMENT_MAX_LENGTH, "Use 5,000 characters or fewer"),
  /** People chosen as mentions. Those whose "@name" is no longer in the text are ignored. */
  mentionIds: z
    .array(idSchema)
    .max(50, "Mention 50 people or fewer")
    .default([])
    .transform((ids) => [...new Set(ids)]),
});

/** The file itself is the request body. */
export const uploadQuerySchema = z.strictObject({
  fileName: z
    .string()
    .trim()
    .min(1, "The file needs a name")
    .max(200, "Use a file name of 200 characters or fewer")
    // Control characters could break a download header, and slashes are never part of a name. Direction marks can make
    // "gpj.exe" look like "exe.jpg".
    .regex(/^[^\p{Cc}\p{Bidi_Control}/\\]+$/u, "The file name contains characters that are not allowed"),
});

export type Comment = z.infer<typeof commentSchema>;
export type CommentPage = z.infer<typeof commentPageSchema>;
export type CommentInput = z.output<typeof commentInputSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type AttachmentLink = z.infer<typeof attachmentLinkSchema>;
