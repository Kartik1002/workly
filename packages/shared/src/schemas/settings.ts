// A company's name and time zone.

import { z } from "zod";

export const companyNameSchema = z.string().trim().min(2, "Enter the company's name").max(160);

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** A name such as Asia/Kolkata. Plain offsets such as +05:30 are refused, because they ignore daylight saving time. */
export const timeZoneSchema = z
  .string()
  .max(64)
  .regex(/^[A-Za-z]/, "Choose a time zone")
  .refine(isTimeZone, "Choose a time zone");

/** The time zone decides when a day begins and ends: what is overdue, due today, and when reminders are sent. */
export const companySettingsSchema = z.object({ name: z.string(), timeZone: z.string() });
export const updateCompanySettingsInputSchema = z.strictObject({ name: companyNameSchema, timeZone: timeZoneSchema });

export type CompanySettings = z.infer<typeof companySettingsSchema>;
export type UpdateCompanySettingsInput = z.infer<typeof updateCompanySettingsInputSchema>;
