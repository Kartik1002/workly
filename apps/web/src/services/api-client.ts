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

interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  signal?: AbortSignal;
}

/** Calls the Workly API and checks that the response has the expected shape. */
export async function apiRequest<Schema extends z.ZodType>(
  path: `/${string}`,
  dataSchema: Schema,
  { method = "GET", body: input, signal }: ApiRequestOptions = {},
): Promise<z.output<Schema>> {
  const response = await fetch(new URL(`/api/v1${path}`, env.NEXT_PUBLIC_API_URL), {
    method,
    signal,
    // Sends the session cookie to the API, which is another origin. Scripts cannot read that cookie.
    credentials: "include",
    ...(input === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
  });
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
