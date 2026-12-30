import {
  type AcceptInvitationInput,
  type ChangePasswordInput,
  type CurrentUser,
  currentUserSchema,
  invitationPreviewSchema,
  type LoginInput,
  type OAuthProvider,
  oauthProvidersSchema,
  oauthStartSchema,
  signInMethodsSchema,
  type StartOAuthInput,
} from "@workly/shared";
import { z } from "zod";

import { setMockUser } from "@/mocks/db";

import { apiRequest } from "./api-client";

export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await apiRequest("/auth/me", currentUserSchema);
  // The other screens still use sample data, which has to know who is looking.
  setMockUser(user);
  return user;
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
