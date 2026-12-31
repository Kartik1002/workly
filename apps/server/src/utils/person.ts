// The few fields of a person that lists show, and who may see the picture.

import type { Person } from "@workly/shared";

import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { avatarUrl } from "./avatar-url.js";

export const PERSON_FIELDS = {
  id: true,
  name: true,
  jobTitle: true,
  avatar: { select: { updatedAt: true } },
} satisfies Prisma.UserSelect;

/** The picture's address is left out for people who are not allowed to load it, such as viewers. */
export function toPerson(actor: Actor, user: Prisma.UserGetPayload<{ select: typeof PERSON_FIELDS }>): Person {
  const canSeePicture = actor.permissions.has("user:read") || user.id === actor.userId;
  return {
    id: user.id,
    name: user.name,
    jobTitle: user.jobTitle,
    avatarUrl: canSeePicture ? avatarUrl(user.id, user.avatar) : null,
  };
}
