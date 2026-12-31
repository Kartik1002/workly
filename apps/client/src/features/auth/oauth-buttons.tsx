// "Continue with Google / GitHub". Shown only for providers that the API has credentials for.

"use client";

import { OAUTH_PROVIDER_NAMES } from "@workly/shared";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOAuthProviders, useStartOAuth } from "@/hooks/use-session";

import { ProviderIcon } from "./provider-icon";

/** Shows only what this installation has credentials for, and nothing at all without any. */
export function OAuthButtons({ invitationToken }: { invitationToken?: string }) {
  const { data: providers, isPending, error } = useOAuthProviders();
  const start = useStartOAuth();
  // Stays busy after success, until the provider's page has loaded.
  const busyWith = start.isPending || start.isSuccess ? start.variables.provider : undefined;

  // The password form beside it still works, or reports that the API cannot be reached.
  if (error || providers?.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        or
      </div>
      {start.error && <Notice tone="error">{start.error instanceof TypeError ? "Workly could not be reached. Check your connection and try again." : start.error.message}</Notice>}
      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : (
        <div className="space-y-2">
          {providers.map((provider) => (
            <Button
              key={provider}
              variant="outline"
              className="w-full"
              disabled={busyWith !== undefined}
              onClick={() => {
                const next = new URLSearchParams(window.location.search).get("next") ?? undefined;
                start.mutate({ provider, ...(invitationToken ? { invitationToken } : { next }) });
              }}
            >
              <ProviderIcon provider={provider} />
              {busyWith === provider ? `Opening ${OAUTH_PROVIDER_NAMES[provider]}…` : `Continue with ${OAUTH_PROVIDER_NAMES[provider]}`}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
