// Every request passes through parseInput before a service sees it.

import { ERROR_CODES } from "@workly/shared";
import type { z } from "zod";

import { AppError, invalidField } from "../utils/app-error.js";

/** Path of the first text with a zero character, or null. PostgreSQL cannot store one, and nobody can type one. */
function findZeroCharacter(input: unknown, path: string[] = []): string | null {
  if (typeof input === "string") return input.includes("\0") ? path.join(".") : null;
  if (typeof input !== "object" || input === null) return null;
  for (const [key, value] of Object.entries(input)) {
    const found = findZeroCharacter(value, [...path, key]);
    if (found !== null) return found;
  }
  return null;
}

/**
 * Validates untrusted request input and returns it fully typed.
 * Usage in a controller: `const query = parseInput(listQuerySchema, req.query);`
 */
export function parseInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const zeroCharacterAt = findZeroCharacter(input);
  if (zeroCharacterAt !== null) throw invalidField(zeroCharacterAt, "This contains a character that is not allowed");
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "The request contains invalid data.", {
      details: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  return result.data;
}
