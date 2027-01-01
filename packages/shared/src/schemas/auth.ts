// Sign-in, passwords and the current person.

import { z } from "zod";

import { PERMISSION_KEYS } from "../constants/permissions.js";
import { ROLE_KEYS } from "../constants/roles.js";
import { companyNameSchema, timeZoneSchema } from "./settings.js";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254));

/** Length matters more than character rules. The upper limit stops huge inputs from tying up the server. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer`);

export const loginInputSchema = z.object({
  email: emailSchema,
  // Not the rules for new passwords: sign-in must not reveal them or lock out older passwords.
  password: z.string().min(1, "Enter your password").max(PASSWORD_MAX_LENGTH),
});

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(PASSWORD_MAX_LENGTH),
    newPassword: newPasswordSchema,
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    path: ["newPassword"],
    error: "Choose a password you are not using now",
  });

/** The secret at the end of a link from an email. */
export const linkTokenSchema = z.string().min(20).max(100);

export const requestPasswordResetInputSchema = z.strictObject({ email: emailSchema });
export const resetPasswordInputSchema = z.strictObject({ token: linkTokenSchema, password: newPasswordSchema });

/** With a mail server, registering a company starts with the email address only. The rest is asked after the link was opened. */
export const requestSignUpInputSchema = z.strictObject({ email: emailSchema });
export const signUpPreviewSchema = z.object({ email: z.string() });
export const completeSignUpInputSchema = z.strictObject({
  token: linkTokenSchema,
  companyName: companyNameSchema,
  /** The browser knows it, so nobody is asked. */
  timeZone: timeZoneSchema,
  name: z.string().trim().min(2, "Enter your full name").max(120),
  password: newPasswordSchema,
});

/** Without a mail server, everything is asked at once and the address stays unconfirmed. */
export const registerCompanyInputSchema = completeSignUpInputSchema.omit({ token: true }).extend({ email: emailSchema });

/** Path of the profile picture on the API, or null. It changes whenever the picture does. */
export const avatarUrlSchema = z.string().startsWith("/").nullable();

export const roleSummarySchema = z.object({ id: z.uuid(), key: z.enum(ROLE_KEYS), name: z.string() });

/** The signed-in person. Permissions are for showing and hiding controls; the API checks them again. */
export const currentUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  jobTitle: z.string(),
  location: z.string().nullable(),
  bio: z.string().nullable(),
  joinedAt: z.iso.date(),
  department: z.string().nullable(),
  avatarUrl: avatarUrlSchema,
  /** Whether notifications also arrive by email. */
  emailNotifications: z.boolean(),
  /** `isDemo`: a shared sample company, where only work on tasks can be changed. */
  organization: z.object({ id: z.uuid(), name: z.string(), timeZone: z.string(), isDemo: z.boolean() }),
  role: roleSummarySchema,
  permissions: z.array(z.enum(PERMISSION_KEYS)),
});

/** What a person may change about their own account themselves. */
export const updateCurrentUserInputSchema = z.strictObject({ emailNotifications: z.boolean() });

/** What this installation offers, for pages that are shown before anyone signed in. */
export const authOptionsSchema = z.object({
  /** False without a mail server. Everything that needs a link by email is then hidden, and registering takes one step. */
  canSendEmail: z.boolean(),
  /** Whether strangers may register a company. */
  canSignUp: z.boolean(),
});

export type UpdateCurrentUserInput = z.infer<typeof updateCurrentUserInputSchema>;
export type AuthOptions = z.infer<typeof authOptionsSchema>;
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetInputSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;
export type RequestSignUpInput = z.infer<typeof requestSignUpInputSchema>;
export type RegisterCompanyInput = z.infer<typeof registerCompanyInputSchema>;
export type CompleteSignUpInput = z.infer<typeof completeSignUpInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
export type RoleSummary = z.infer<typeof roleSummarySchema>;
export type CurrentUser = z.infer<typeof currentUserSchema>;
