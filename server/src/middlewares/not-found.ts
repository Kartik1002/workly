// Answers requests that match no route.

import { ERROR_CODES } from "@workly/shared";
import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

export const notFound: RequestHandler = (req) => {
  throw new AppError(404, ERROR_CODES.NOT_FOUND, `No route matches ${req.method} ${req.path}.`);
};
