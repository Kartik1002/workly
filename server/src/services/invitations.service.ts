// The only way to join a company without an administrator typing a password. Registering a new company is in sign-up.service.ts.

import {
  type CreatedInvitation,
  type CreateInvitationInput,
  type Invitation,
  type InvitationPreview,
  roleSummarySchema,
} from "@workly/shared";

import { env } from "../config/env.js";
import { INVITATION_LIFETIME_MS } from "../config/session.js";
import { type Db, prisma } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Actor } from "../types/actor.js";
import { todayIn } from "../utils/dates.js";
import { createToken, hashToken } from "../utils/tokens.js";
import { notFound } from "./authorization.service.js";
import { canEmail, sendEmail } from "./email.service.js";
import { TRANSACTION_OPTIONS } from "./project-change.service.js";
import { assertReferencesExist, assertRoleWithinReach, emailInUse } from "./users.service.js";

const INVITATION_FIELDS = {
  id: true,
  name: true,
  email: true,
  jobTitle: true,
  expiresAt: true,
  role: { select: { id: true, key: true, name: true } },
  invitedBy: { select: { name: true } },
} satisfies Prisma.InvitationSelect;

type InvitationRow = Prisma.InvitationGetPayload<{ select: typeof INVITATION_FIELDS }>;

function toInvitation({ role, invitedBy, expiresAt, ...fields }: InvitationRow): Invitation {
  return {
    ...fields,
    role: roleSummarySchema.parse(role),
    invitedBy: invitedBy.name,
    expiresAt: expiresAt.toISOString(),
    isExpired: expiresAt.getTime() <= Date.now(),
  };
}

export async function listInvitations(actor: Actor): Promise<Invitation[]> {
  const invitations = await prisma.invitation.findMany({
    where: { organizationId: actor.organizationId },
    select: INVITATION_FIELDS,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return invitations.map(toInvitation);
}

/** Waited for, because the person who invites must know whether to send the link themselves. */
async function emailInvitation(actor: Actor, { email, name, role, invitedBy, link }: InvitationRow & { link: string }): Promise<boolean> {
  if (!canEmail(email)) return false;
  const organization = await prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { name: true } });
  const { outcome } = await sendEmail({
    to: email,
    subject: `${invitedBy.name} invited you to ${organization.name} on Workly`,
    heading: `Join ${organization.name} on Workly`,
    paragraphs: [
      `Hello ${name},`,
      `${invitedBy.name} invited you to join ${organization.name} as ${role.name}. Workly is where the team plans its projects and tasks.`,
      `The link works once, for ${INVITATION_LIFETIME_MS / 86_400_000} days. Do not forward it: whoever opens it can join in your name.`,
    ],
    action: { label: "Join the team", url: link },
    footer: "If you do not know this company, ignore this message. Nothing happens without you.",
  });
  return outcome !== "failed";
}

/** Inviting the same email again replaces the earlier invitation, whose link then stops working. */
export async function createInvitation(actor: Actor, input: CreateInvitationInput): Promise<CreatedInvitation> {
  const { organizationId, userId } = actor;
  const { email, departmentId = null, ...fields } = input;
  await assertRoleWithinReach(actor, input.roleId, prisma);
  await assertReferencesExist(actor, { departmentId });
  if (await prisma.user.count({ where: { email } })) throw emailInUse();

  const token = createToken();
  const data = {
    ...fields,
    departmentId,
    tokenHash: hashToken(token),
    invitedById: userId,
    expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
  };
  const invitation = await prisma.invitation.upsert({
    where: { organizationId_email: { organizationId, email } },
    create: { ...data, organizationId, email },
    update: data,
    select: INVITATION_FIELDS,
  });
  // After "#", because browsers never send that part to a server, so the token stays out of every log.
  const link = `${env.WEB_ORIGIN}/invite#${token}`;
  const emailSent = await emailInvitation(actor, { ...invitation, link });
  return { invitation: toInvitation(invitation), link, emailSent };
}

export async function revokeInvitation(actor: Actor, id: string): Promise<void> {
  const { count } = await prisma.invitation.deleteMany({ where: { id, organizationId: actor.organizationId } });
  if (count === 0) throw notFound("Invitation");
}

/** Null if it is unknown, used or expired, or if the person who sent it has since lost their account. */
export function findInvitation(token: string, db: Db = prisma) {
  return db.invitation.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() }, invitedBy: { deactivatedAt: null } },
    include: { organization: { select: { name: true, timeZone: true } }, role: { select: { id: true, key: true, name: true } } },
  });
}

export async function previewInvitation(token: string): Promise<InvitationPreview> {
  const invitation = await findInvitation(token);
  if (!invitation) throw notFound("Invitation");
  const { name, email, organization, role } = invitation;
  return { name, email, organization: organization.name, role: roleSummarySchema.parse(role).key };
}

/**
 * Creates the account that the invitation describes and uses the invitation up. Returns null if it is not valid any
 * more. `complete` adds what else must exist together with the account.
 */
export async function acceptInvitation(
  token: string,
  passwordHash: string | null,
  complete?: (tx: Db, userId: string) => Promise<void>,
): Promise<string | null> {
  return prisma.$transaction(async (tx) => {
    const invitation = await findInvitation(token, tx);
    if (!invitation) return null;
    const { id, organizationId, email, name, jobTitle, roleId, departmentId, invitedById, organization } = invitation;
    // Whoever deletes it may use it. A second request at the same moment waits here and then finds nothing.
    const { count } = await tx.invitation.deleteMany({ where: { id, tokenHash: hashToken(token) } });
    if (count === 0) return null;
    const user = await tx.user.create({
      data: {
        organizationId,
        email,
        name,
        jobTitle,
        roleId,
        departmentId,
        passwordHash,
        joinedAt: todayIn(organization.timeZone),
        createdById: invitedById,
        updatedById: invitedById,
      },
      select: { id: true },
    });
    await complete?.(tx, user.id);
    return user.id;
  }, TRANSACTION_OPTIONS);
}
