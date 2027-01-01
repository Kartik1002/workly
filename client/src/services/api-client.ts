// The only place that calls fetch. Adds the session cookie, checks each answer with Zod and turns failures into
// ApiClientError.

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
  /** A Blob is sent as it is, anything else as JSON. Without a type of its own, it is sent as an unknown file. */
  body?: unknown;
  signal?: AbortSignal;
}

/** Address of a path of the API, such as a picture. Without an address of its own, the API shares the one of the page. */
export function toApiUrl(path: string): string {
  return env.NEXT_PUBLIC_API_URL ? new URL(path, env.NEXT_PUBLIC_API_URL).href : path;
}

/** Leaves out empty values, so clearing a filter removes it from the request. */
export function toQueryString(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).flatMap(([key, value]) =>
    value === undefined || value === "" ? [] : [[key, String(value)]],
  );
  return entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : "";
}

function toRequestBody(input: unknown): RequestInit {
  if (input === undefined) return {};
  const isFile = input instanceof Blob;
  return {
    headers: { "Content-Type": isFile ? input.type || "application/octet-stream" : "application/json" },
    body: isFile ? input : JSON.stringify(input),
  };
}

/** Calls the Workly API and checks that the response has the expected shape. */
export async function apiRequest<Schema extends z.ZodType>(
  path: `/${string}`,
  dataSchema: Schema,
  { method = "GET", body: input, signal }: ApiRequestOptions = {},
): Promise<z.output<Schema>> {
  const response = await fetch(toApiUrl(`/api/v1${path}`), {
    method,
    signal,
    // Sends the session cookie, also when the API is another origin. Scripts cannot read that cookie.
    credentials: "include",
    ...toRequestBody(input),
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
