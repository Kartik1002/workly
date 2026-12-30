import { type ChangePasswordInput, type CurrentUser, currentUserSchema, type LoginInput } from "@workly/shared";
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
