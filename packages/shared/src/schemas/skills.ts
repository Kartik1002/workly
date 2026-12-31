// Skills and departments.

import { z } from "zod";

const name = z.string().trim().min(1, "Enter a name").max(60, "Use 60 characters or fewer");

export const namedItemSchema = z.object({ id: z.uuid(), name: z.string() });

/** `userCount` includes deactivated people, because their profile still shows the skill. */
export const skillSchema = namedItemSchema.extend({ userCount: z.number() });

export const skillInputSchema = z.strictObject({ name });
export const departmentInputSchema = z.strictObject({ name });

export type NamedItem = z.infer<typeof namedItemSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type SkillInput = z.infer<typeof skillInputSchema>;
export type DepartmentInput = z.infer<typeof departmentInputSchema>;
