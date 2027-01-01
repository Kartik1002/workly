// API requests for signing in, passwords, invitations and connected accounts.

import {
  type AcceptInvitationInput,
  authOptionsSchema,
  type ChangePasswordInput,
  type CompleteSignUpInput,
  type CurrentUser,
  currentUserSchema,
  invitationPreviewSchema,
  type LoginInput,
  type OAuthProvider,
  oauthProvidersSchema,
  oauthStartSchema,
  type RequestPasswordResetInput,
  type RequestSignUpInput,
  type ResetPasswordInput,
  signInMethodsSchema,
  signUpPreviewSchema,
  type StartOAuthInput,
  type UpdateCurrentUserInput,
} from "@workly/shared";
import { z } from "zod";

import { setCompanyTimeZone } from "@/lib/dates";

import { apiRequest } from "./api-client";

export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await apiRequest("/auth/me", currentUserSchema);
  setCompanyTimeZone(user.organization.timeZone);
  return user;
}

export function updateCurrentUser(input: UpdateCurrentUserInput): Promise<CurrentUser> {
  return apiRequest("/auth/me", currentUserSchema, { method: "PATCH", body: input });
}

export function getAuthOptions() {
  return apiRequest("/auth/options", authOptionsSchema);
}

export async function login(input: LoginInput): Promise<void> {
  await apiRequest("/auth/login", z.null(), { method: "POST", body: input });
}

export async function logout(): Promise<void> {
  await apiRequest("/auth/logout", z.null(), { method: "POST" });
}

export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await apiRequest("/auth/change-password", z.null(), { method: "POST", body: input });
}

export async function requestPasswordReset(input: RequestPasswordResetInput): Promise<void> {
  await apiRequest("/auth/password-reset/request", z.null(), { method: "POST", body: input });
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await apiRequest("/auth/password-reset/complete", z.null(), { method: "POST", body: input });
}

// ---------- Registering a company ----------

export async function requestSignUp(input: RequestSignUpInput): Promise<void> {
  await apiRequest("/auth/sign-up/request", z.null(), { method: "POST", body: input });
}

export function previewSignUp(token: string) {
  return apiRequest("/auth/sign-up/preview", signUpPreviewSchema, { method: "POST", body: { token } });
}

export async function completeSignUp(input: CompleteSignUpInput): Promise<void> {
  await apiRequest("/auth/sign-up/complete", z.null(), { method: "POST", body: input });
}

// ---------- Google and GitHub ----------

export function listOAuthProviders() {
  return apiRequest("/auth/oauth/providers", oauthProvidersSchema);
}

/** Returns the page at the provider where the person continues. */
export function startOAuth(provider: OAuthProvider, input: StartOAuthInput) {
  return apiRequest(`/auth/oauth/${provider}/start`, oauthStartSchema, { method: "POST", body: input });
}

export function getSignInMethods() {
  return apiRequest("/auth/sign-in-methods", signInMethodsSchema);
}

export function connectAccount(provider: OAuthProvider, currentPassword?: string) {
  return apiRequest(`/auth/sign-in-methods/${provider}`, oauthStartSchema, { method: "POST", body: { currentPassword } });
}

export async function disconnectAccount(provider: OAuthProvider): Promise<void> {
  await apiRequest(`/auth/sign-in-methods/${provider}`, z.null(), { method: "DELETE" });
}

// ---------- Joining with an invitation ----------

export function previewInvitation(token: string) {
  return apiRequest("/auth/invitation/preview", invitationPreviewSchema, { method: "POST", body: { token } });
}

export async function acceptInvitation(input: AcceptInvitationInput): Promise<void> {
  await apiRequest("/auth/invitation/accept", z.null(), { method: "POST", body: input });
}
