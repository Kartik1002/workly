import { ERROR_CODES } from "@workly/shared";
import type { z } from "zod";

import { AppError } from "../utils/app-error.js";

/**
 * Validates untrusted request input and returns it fully typed.
 * Usage in a controller: `const query = parseInput(listQuerySchema, req.query);`
 */
export function parseInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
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
