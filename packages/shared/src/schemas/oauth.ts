// Sign-in with Google and GitHub, invitations and connected accounts.

import { z } from "zod";

import { ROLE_KEYS } from "../constants/roles.js";
import { newPasswordSchema, PASSWORD_MAX_LENGTH, roleSummarySchema } from "./auth.js";
import { createUserInputSchema, idSchema } from "./users.js";

/** As they appear in addresses. */
export const OAUTH_PROVIDERS = ["google", "github"] as const;
export const OAUTH_PROVIDER_NAMES: Record<OAuthProvider, string> = { google: "Google", github: "GitHub" };

/** Sent back to the web app in the address, so the codes say no more than the person at the browser may know. */
export const OAUTH_ERRORS = [
  "cancelled",
  /** The answer did not belong to a request from this browser, was too old, or the provider had a problem. */
  "failed",
  "email_unverified",
  /** Nobody with this email, or their account is deactivated. */
  "no_account",
  /** The email belongs to an account, but the provider cannot prove that the mailbox is still theirs. */
  "confirm_with_password",
  "already_linked",
  "linked_elsewhere",
  "invitation_invalid",
  "invitation_email",
] as const;

export const oauthProviderSchema = z.enum(OAUTH_PROVIDERS);
export const oauthErrorSchema = z.enum(OAUTH_ERRORS);

const invitationToken = z.string().min(20).max(100);

export const startOAuthInputSchema = z.strictObject({
  /** Path in the web app to open afterwards. */
  next: z.string().max(2000).optional(),
  invitationToken: invitationToken.optional(),
});

export const connectAccountInputSchema = z.strictObject({
  /** Needed whenever the account has a password. */
  currentPassword: z.string().max(PASSWORD_MAX_LENGTH).optional(),
});

/** The page at the provider where the person continues. */
export const oauthStartSchema = z.object({ url: z.url() });

/** Providers that this installation has credentials for. */
export const oauthProvidersSchema = z.array(oauthProviderSchema);

export const signInMethodsSchema = z.object({
  hasPassword: z.boolean(),
  available: oauthProvidersSchema,
  connected: z.array(z.object({ provider: oauthProviderSchema, email: z.string(), connectedAt: z.iso.datetime() })),
});

// ---------- Invitations ----------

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

export const invitationTokenInputSchema = z.strictObject({ token: invitationToken });
export const acceptInvitationInputSchema = z.strictObject({ token: invitationToken, password: newPasswordSchema });

/** What the invited person sees before joining. */
export const invitationPreviewSchema = z.object({
  organization: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLE_KEYS),
});

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export type OAuthError = (typeof OAUTH_ERRORS)[number];
export type StartOAuthInput = z.infer<typeof startOAuthInputSchema>;
export type OAuthStart = z.infer<typeof oauthStartSchema>;
export type SignInMethods = z.infer<typeof signInMethodsSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationInputSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
export type CreatedInvitation = z.infer<typeof createdInvitationSchema>;
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationInputSchema>;
