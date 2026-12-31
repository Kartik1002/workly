// File sizes in words, and a first check before an upload.

import { ATTACHMENT_MAX_BYTES, attachmentExtension } from "@workly/shared";

const UNITS = ["B", "KB", "MB", "GB"];

export function formatFileSize(bytes: number): string {
  const unit = Math.min(Math.floor(Math.log2(Math.max(bytes, 1)) / 10), UNITS.length - 1);
  const value = bytes / 1024 ** unit;
  return `${unit === 0 || value >= 100 ? Math.round(value) : value.toFixed(1)} ${UNITS[unit]}`;
}

/** Why a file cannot be uploaded, before sending it. Only saves waiting: the API checks again, including the contents. */
export function checkFile({ name, size }: { name: string; size: number }): string | null {
  if (!attachmentExtension(name)) return "This type of file is not accepted";
  if (size === 0) return "The file is empty";
  if (size > ATTACHMENT_MAX_BYTES) return `The file is larger than ${formatFileSize(ATTACHMENT_MAX_BYTES)}`;
  return null;
}
