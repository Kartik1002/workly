import { findOrThrow, getDb, respond } from "@/mocks/db";
import { ADMIN_ID, EMPLOYEE_ID } from "@/mocks/seed";
import type { ProfileInput, User } from "@/types/user";

export function getCurrentUser(): Promise<User> {
  const db = getDb();
  return respond(findOrThrow(db.users, db.currentUserId, "User"));
}

export function updateProfile(input: ProfileInput): Promise<User> {
  const db = getDb();
  const user = findOrThrow(db.users, db.currentUserId, "User");
  Object.assign(user, input);
  return respond(user);
}

/** Prototype only: previews the other dashboard. Real roles will come from the signed-in session. */
export function switchDemoUser(view: "admin" | "employee"): Promise<User> {
  getDb().currentUserId = view === "admin" ? ADMIN_ID : EMPLOYEE_ID;
  return getCurrentUser();
}
