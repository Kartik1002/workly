import { z } from "zod";

import { PERMISSION_KEYS } from "../constants/permissions.js";
import { emailSchema, newPasswordSchema, roleSummarySchema } from "./auth.js";

export const idSchema = z.uuid("Must be a valid ID");

export const userSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  jobTitle: z.string(),
  role: roleSummarySchema,
  isActive: z.boolean(),
});

export const userPageSchema = z.object({
  items: z.array(userSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const name = z.string().trim().min(2).max(120);
const jobTitle = z.string().trim().min(2).max(120);

// strictObject: an unexpected field, such as organizationId, is an error instead of being ignored.
export const createUserInputSchema = z.strictObject({
  name,
  jobTitle,
  email: emailSchema,
  roleId: idSchema,
  password: newPasswordSchema,
});

export const updateUserInputSchema = z
  // A new password replaces a forgotten one and signs the person out.
  .strictObject({ name, jobTitle, roleId: idSchema, isActive: z.boolean(), password: newPasswordSchema })
  .partial()
  .refine((input) => Object.keys(input).length > 0, { error: "Send at least one field to change" });

export const roleSchema = roleSummarySchema.extend({
  description: z.string(),
  permissions: z.array(z.enum(PERMISSION_KEYS)),
});

export const updateRolePermissionsInputSchema = z.strictObject({ permissions: z.array(z.enum(PERMISSION_KEYS)) });

export type User = z.infer<typeof userSchema>;
export type UserPage = z.infer<typeof userPageSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserInputSchema>;
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;
export type Role = z.infer<typeof roleSchema>;
