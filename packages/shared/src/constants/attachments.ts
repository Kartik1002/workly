// Which files may be attached and how large they may be. Used by the browser and the API.

/** Vercel refuses requests above 4.5 MB before they reach the API. */
export const ATTACHMENT_MAX_BYTES = 4 * 1024 * 1024;
export const MAX_ATTACHMENTS = 50;

const OFFICE = "application/vnd.openxmlformats-officedocument";

/**
 * Accepted files. The name's ending decides the type, because browsers report different types for the same file. The API
 * also checks that the contents fit. SVG and HTML are missing on purpose: they can contain scripts.
 */
export const ATTACHMENT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  docx: `${OFFICE}.wordprocessingml.document`,
  xlsx: `${OFFICE}.spreadsheetml.sheet`,
  pptx: `${OFFICE}.presentationml.presentation`,
  zip: "application/zip",
  txt: "text/plain",
  log: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  json: "application/json",
} as const;

export type AttachmentExtension = keyof typeof ATTACHMENT_TYPES;
export type AttachmentMimeType = (typeof ATTACHMENT_TYPES)[AttachmentExtension];

/** For the `accept` attribute of a file field. */
export const ATTACHMENT_ACCEPT = Object.keys(ATTACHMENT_TYPES).map((extension) => `.${extension}`).join(",");

export function attachmentExtension(fileName: string): AttachmentExtension | null {
  const ending = /\.([^.]+)$/.exec(fileName)?.[1]?.toLowerCase() ?? "";
  return Object.hasOwn(ATTACHMENT_TYPES, ending) ? (ending as AttachmentExtension) : null;
}
