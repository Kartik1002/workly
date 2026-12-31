import type { Permission } from "@workly/shared";

/** Rules for comments and files that depend on who added them. The caller has checked that the person reaches the task. */

type Permissions = ReadonlySet<Permission>;

/** Nobody can put words in someone else's mouth, not even a moderator. */
export function canEditComment(permissions: Permissions, isAuthor: boolean): boolean {
  return isAuthor && permissions.has("comment:create");
}

export function canDeleteComment(permissions: Permissions, isAuthor: boolean): boolean {
  return canEditComment(permissions, isAuthor) || permissions.has("comment:moderate");
}

export function canDeleteAttachment(permissions: Permissions, isUploader: boolean): boolean {
  return (isUploader && permissions.has("attachment:create")) || permissions.has("task:manage");
}
