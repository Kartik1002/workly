// What every page needs: TanStack Query, which loads and caches data from the API, and the light or dark theme.

"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { type ReactNode, useState } from "react";

import { ApiClientError } from "@/services/api-client";

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Repeating a rejected (4xx) request cannot succeed, so only retry other failures.
        retry: (failureCount, error) =>
          !(error instanceof ApiClientError && error.status < 500) && failureCount < 2,
      },
    },
  });
}

export function AppProviders({ children }: { children: ReactNode }) {
  // Created in state, not at module level, so server requests never share one user's cached data.
  const [queryClient] = useState(createQueryClient);

  return (
    // Follows the computer until someone chooses. The choice stays in this browser, and is applied before the first paint.
    <ThemeProvider attribute="class" defaultTheme="system" storageKey="workly.theme" disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
