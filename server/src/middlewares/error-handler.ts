// The only place that turns errors into answers. Unexpected errors are logged and never shown.

import { ERROR_CODES, type ApiErrorResponse } from "@workly/shared";
import type { ErrorRequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

/** Errors raised by Express itself, such as malformed JSON or an oversized body. */
function isHttpClientError(error: unknown): error is Error & { status: number } {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  );
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (isHttpClientError(error) && error.status === 413) {
    return new AppError(413, ERROR_CODES.BAD_REQUEST, "This is larger than the allowed size.", { cause: error });
  }
  if (isHttpClientError(error)) {
    return new AppError(error.status, ERROR_CODES.BAD_REQUEST, "The request could not be read.", { cause: error });
  }
  return new AppError(500, ERROR_CODES.INTERNAL_ERROR, "Something went wrong.", { cause: error });
}

/** The only place that turns errors into responses. Express 5 also sends rejected promises here. */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const appError = toAppError(error);

  if (appError.statusCode >= 500) {
    req.log.error({ err: error }, "Request failed");
  }

  const body: ApiErrorResponse = {
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
      ...(typeof req.id === "string" ? { requestId: req.id } : {}),
    },
  };
  res.status(appError.statusCode).json(body);
};
