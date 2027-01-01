// Connects React Hook Form with the API: errors next to their field, and only changed values sent.

import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiClientError } from "@/services/api-client";

/** Puts refusals from the API, such as "email already in use", next to the field they are about. */
export function showFieldErrors<Values extends FieldValues>(
  error: Error,
  fields: readonly string[],
  setError: UseFormSetError<Values>,
): void {
  const details = error instanceof ApiClientError ? (error.details ?? []) : [];
  for (const { path, message } of details) {
    if (fields.includes(path)) setError(path as Path<Values>, { message }, { shouldFocus: true });
  }
}

/** Only what was edited, so saving cannot undo a colleague's change to another field. */
export function pickChanged<Input extends object>(input: Input, dirtyFields: Partial<Record<keyof Input, unknown>>): Partial<Input> {
  return Object.fromEntries(Object.entries(input).filter(([field]) => dirtyFields[field as keyof Input])) as Partial<Input>;
}
