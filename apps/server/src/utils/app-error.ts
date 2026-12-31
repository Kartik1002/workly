// Errors with a status code and a message that people may read. Anything else becomes a 500.

import { ERROR_CODES, type ErrorCode, type FieldError } from "@workly/shared";

interface AppErrorOptions {
  details?: FieldError[];
  cause?: unknown;
}

/** An expected failure whose message is safe to show to the client. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details: FieldError[] | undefined;

  constructor(statusCode: number, code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = options.details;
  }
}

/** The input has the right shape, but a value does not fit the stored data. */
export function invalidField(path: string, message: string): AppError {
  return new AppError(400, ERROR_CODES.VALIDATION_ERROR, "The request contains invalid data.", {
    details: [{ path, message }],
  });
}
