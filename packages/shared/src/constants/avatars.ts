// Limits for profile pictures.

/** Pictures arrive already reduced by the browser. The database enforces the same limits. */
export const AVATAR_MAX_BYTES = 256 * 1024;
/** SVG is missing on purpose: it can contain scripts. */
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];
