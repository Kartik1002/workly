// Address of a profile picture.

/** The version changes with the picture, so browsers can cache each URL for a long time. */
export function avatarUrl(userId: string, avatar: { updatedAt: Date } | null): string | null {
  return avatar && `/api/v1/users/${userId}/avatar?v=${avatar.updatedAt.getTime()}`;
}
