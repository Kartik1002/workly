// Asks both health endpoints of the API.

import { ERROR_CODES, readinessSchema } from "@workly/shared";
import { useQuery } from "@tanstack/react-query";

import { ApiClientError, apiRequest } from "@/services/api-client";

export type SystemStatus = "connected" | "database-unavailable" | "api-unreachable";

async function fetchSystemStatus(signal: AbortSignal): Promise<SystemStatus> {
  try {
    await apiRequest("/health/ready", readinessSchema, { signal });
    return "connected";
  } catch (error) {
    if (error instanceof ApiClientError && error.code === ERROR_CODES.DATABASE_UNAVAILABLE) {
      return "database-unavailable";
    }
    // fetch reports an unreachable server, or a CORS rejection, as a TypeError.
    if (error instanceof TypeError) {
      return "api-unreachable";
    }
    throw error;
  }
}

export function useSystemStatus() {
  return useQuery({
    queryKey: ["system-status"],
    queryFn: ({ signal }) => fetchSystemStatus(signal),
    staleTime: 0,
  });
}
