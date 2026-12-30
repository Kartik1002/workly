import type { ErrorCode, FieldError } from "@workly/shared";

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
