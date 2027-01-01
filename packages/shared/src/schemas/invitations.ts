// Invitations: creating one, and joining with it.

import { z } from "zod";

import { ROLE_KEYS } from "../constants/roles.js";
import { linkTokenSchema, newPasswordSchema, roleSummarySchema } from "./auth.js";
import { createUserInputSchema, idSchema } from "./users.js";

const { name, email, jobTitle, roleId, departmentId } = createUserInputSchema.shape;
export const createInvitationInputSchema = z.strictObject({ name, email, jobTitle, roleId, departmentId });

export const invitationSchema = z.object({
  id: idSchema,
  name: z.string(),
  email: z.string(),
  jobTitle: z.string(),
  role: roleSummarySchema,
  invitedBy: z.string(),
  expiresAt: z.iso.datetime(),
  isExpired: z.boolean(),
});

/** The link contains the token, which is shown only once. Without an email, whoever invites has to pass it on. */
export const createdInvitationSchema = z.object({ invitation: invitationSchema, link: z.url(), emailSent: z.boolean() });

export const invitationTokenInputSchema = z.strictObject({ token: linkTokenSchema });
export const acceptInvitationInputSchema = z.strictObject({ token: linkTokenSchema, password: newPasswordSchema });

/** What the invited person sees before joining. */
export const invitationPreviewSchema = z.object({
  organization: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLE_KEYS),
});

export type CreateInvitationInput = z.infer<typeof createInvitationInputSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
export type CreatedInvitation = z.infer<typeof createdInvitationSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationInputSchema>;
