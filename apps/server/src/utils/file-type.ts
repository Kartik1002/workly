// Recognises files by their contents, because a name can lie.

import { ATTACHMENT_TYPES, attachmentExtension, type AttachmentMimeType } from "@workly/shared";

type Check = (data: Buffer) => boolean;

const startsWith =
  (...signatures: string[]): Check =>
  (data) =>
    signatures.some((signature) => data.subarray(0, signature.length).equals(Buffer.from(signature, "latin1")));

const isZip = startsWith("PK\x03\x04");
/** Word, Excel and PowerPoint files are ZIP archives that contain this entry. */
const isOffice: Check = (data) => isZip(data) && data.includes("[Content_Types].xml");
/** Text never contains a zero byte, and programs nearly always do. */
const isText: Check = (data) => !data.includes(0);

const CONTENT_CHECKS: Record<AttachmentMimeType, Check> = {
  "image/png": startsWith("\x89PNG\r\n\x1a\n"),
  "image/jpeg": startsWith("\xff\xd8\xff"),
  "image/webp": (data) => startsWith("RIFF")(data) && data.subarray(8, 12).toString("latin1") === "WEBP",
  "image/gif": startsWith("GIF87a", "GIF89a"),
  "application/pdf": startsWith("%PDF-"),
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": isOffice,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": isOffice,
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": isOffice,
  "application/zip": isZip,
  "text/plain": isText,
  "text/markdown": isText,
  "text/csv": isText,
  "application/json": isText,
};

/**
 * The type of an accepted file, or null. It never relies on the type stated by the client: the name decides what the
 * file claims to be, and the contents must agree.
 */
export function detectAttachmentType(fileName: string, data: Buffer): AttachmentMimeType | null {
  const extension = attachmentExtension(fileName);
  if (!extension) return null;
  const mimeType = ATTACHMENT_TYPES[extension];
  return CONTENT_CHECKS[mimeType](data) ? mimeType : null;
}
