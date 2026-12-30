import { apiErrorResponseSchema, type ErrorCode, type FieldError } from "@workly/shared";
import { z } from "zod";

import { env } from "@/config/env";

/** The API answered with an error. A network failure throws the browser's own TypeError instead. */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: FieldError[],
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/** Calls the Workly API and checks that the response has the expected shape. */
export async function apiRequest<Schema extends z.ZodType>(
  path: `/${string}`,
  dataSchema: Schema,
  init?: RequestInit,
): Promise<z.output<Schema>> {
  const response = await fetch(new URL(`/api/v1${path}`, env.NEXT_PUBLIC_API_URL), init);
  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const parsed = apiErrorResponseSchema.safeParse(body);
    if (!parsed.success) {
      throw new Error(`The API returned an unexpected ${response.status} response.`);
    }
    const { code, message, details, requestId } = parsed.data.error;
    throw new ApiClientError(response.status, code, message, details, requestId);
  }

  const { data } = z.object({ data: z.unknown() }).parse(body);
  return dataSchema.parse(data);
}
