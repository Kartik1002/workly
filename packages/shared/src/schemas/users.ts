// Employees, roles and their lists.

import { z } from "zod";

import { PERMISSION_KEYS } from "../constants/permissions.js";
import { ROLE_KEYS } from "../constants/roles.js";
import { avatarUrlSchema, emailSchema, newPasswordSchema, roleSummarySchema } from "./auth.js";
import { pageOf, pageQueryFields } from "./pagination.js";
import { namedItemSchema } from "./skills.js";

export const idSchema = z.uuid("Must be a valid ID");

export const USER_STATUSES = ["ACTIVE", "DEACTIVATED"] as const;
export const USER_SORT_FIELDS = ["name", "joinedAt"] as const;

export const userSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  jobTitle: z.string(),
  department: namedItemSchema.nullable(),
  role: roleSummarySchema,
  skills: z.array(namedItemSchema),
  joinedAt: z.iso.date(),
  isActive: z.boolean(),
  avatarUrl: avatarUrlSchema,
});

export const userDetailsSchema = userSchema.extend({
  location: z.string().nullable(),
  bio: z.string().nullable(),
  deactivatedAt: z.iso.datetime().nullable(),
});

export const userPageSchema = pageOf(userSchema);

export const listUsersQuerySchema = z.object({
  ...pageQueryFields,
  /** Part of the name or email. */
  search: z.string().trim().max(100).optional(),
  departmentId: idSchema.optional(),
  role: z.enum(ROLE_KEYS).optional(),
  /** People whose role allows this, for example to offer possible project managers. */
  permission: z.enum(PERMISSION_KEYS).optional(),
  /** Comma-separated IDs. People must have all of them. */
  skillIds: z
    .string()
    .transform((value) => [...new Set(value.split(","))])
    .pipe(z.array(idSchema).max(10))
    .optional(),
  status: z.enum(USER_STATUSES).optional(),
  sortBy: z.enum(USER_SORT_FIELDS).default("name"),
  sortDirection: z.enum(["asc", "desc"]).default("asc"),
});

const profileFields = {
  name: z.string().trim().min(2, "Enter a full name").max(120),
  jobTitle: z.string().trim().min(2, "Enter a job title").max(120),
  email: emailSchema,
  roleId: idSchema,
  departmentId: idSchema.nullable(),
  skillIds: z
    .array(idSchema)
    .max(30, "Choose 30 skills or fewer")
    .transform((ids) => [...new Set(ids)]),
  joinedAt: z.iso.date("Enter a date"),
};

// strictObject: an unexpected field, such as organizationId, is an error instead of being ignored.
export const createUserInputSchema = z.strictObject({
  ...profileFields,
  departmentId: profileFields.departmentId.optional(),
  skillIds: profileFields.skillIds.optional(),
  /** Defaults to today. */
  joinedAt: profileFields.joinedAt.optional(),
  password: newPasswordSchema,
});

export const updateUserInputSchema = z
  // skillIds replaces the whole list. A new password replaces a forgotten one and signs the person out.
  .strictObject({ ...profileFields, isActive: z.boolean(), password: newPasswordSchema })
  .partial()
  .refine((input) => Object.keys(input).length > 0, { error: "Send at least one field to change" });

export const roleSchema = roleSummarySchema.extend({
  description: z.string(),
  permissions: z.array(z.enum(PERMISSION_KEYS)),
});

export const updateRolePermissionsInputSchema = z.strictObject({ permissions: z.array(z.enum(PERMISSION_KEYS)) });

export type UserStatus = (typeof USER_STATUSES)[number];
export type UserSortField = (typeof USER_SORT_FIELDS)[number];
export type User = z.infer<typeof userSchema>;
export type UserDetails = z.infer<typeof userDetailsSchema>;
export type UserPage = z.infer<typeof userPageSchema>;
export type ListUsersQuery = z.output<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserInputSchema>;
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;
export type Role = z.infer<typeof roleSchema>;
