// Profile pictures, which are stored in PostgreSQL.

import { type AvatarMimeType, ERROR_CODES } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import type { Actor } from "../types/actor.js";
import { AppError, invalidField } from "../utils/app-error.js";
import { findManageableUser } from "./users.service.js";

/** Recognises a picture by its first bytes, because the type stated by the client can be wrong. */
export function detectImageType(data: Uint8Array): AvatarMimeType | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...data.subarray(start, end));
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data[0] === 0x89 && ascii(1, 8) === "PNG\r\n\x1a\n") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function getAvatar(actor: Actor, userId: string) {
  const avatar = await prisma.userAvatar.findFirst({
    where: { userId, user: { organizationId: actor.organizationId } },
    select: { mimeType: true, data: true },
  });
  if (!avatar) throw new AppError(404, ERROR_CODES.NOT_FOUND, "Picture not found.");
  return avatar;
}

/** People change their own picture. Anyone else's needs control over that account. */
async function assertMayChangePicture(actor: Actor, userId: string): Promise<void> {
  if (userId !== actor.userId) await findManageableUser(actor, userId, prisma);
}

export async function saveAvatar(actor: Actor, userId: string, data: Uint8Array<ArrayBuffer>): Promise<void> {
  const mimeType = detectImageType(data);
  if (!mimeType) throw invalidField("picture", "Choose a JPEG, PNG or WebP picture");
  await assertMayChangePicture(actor, userId);
  await prisma.userAvatar.upsert({
    where: { userId },
    create: { userId, mimeType, data },
    update: { mimeType, data },
    select: { userId: true },
  });
}

export async function deleteAvatar(actor: Actor, userId: string): Promise<void> {
  await assertMayChangePicture(actor, userId);
  await prisma.userAvatar.deleteMany({ where: { userId } });
}
