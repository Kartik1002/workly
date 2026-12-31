// The shape of every error answer.

import { z } from "zod";

import { ERROR_CODES } from "../constants/error-codes.js";

export const fieldErrorSchema = z.object({
  /** Dot-separated path to the invalid field, for example "address.city". */
  path: z.string(),
  message: z.string(),
});

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    details: z.array(fieldErrorSchema).optional(),
    requestId: z.string().optional(),
  }),
});

export type FieldError = z.infer<typeof fieldErrorSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
