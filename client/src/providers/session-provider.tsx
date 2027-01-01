// Holds the signed-in person for all pages of the app.

"use client";

import { type CurrentUser, ERROR_CODES, type Permission } from "@workly/shared";
import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, use, useEffect } from "react";

import { ErrorState, LoadingRows } from "@/components/shared/states";
import { ApiClientError } from "@/services/api-client";
import { getCurrentUser } from "@/services/session.service";

const CurrentUserContext = createContext<CurrentUser | null>(null);

function isSignedOut(error: Error | null): boolean {
  return error instanceof ApiClientError && error.code === ERROR_CODES.UNAUTHENTICATED;
}

/**
 * Loads the signed-in person before showing any page inside it, and sends everyone else to sign in. This is
 * for convenience, not security: the pages contain no private data until the API has checked the session.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { data: user, error, refetch } = useQuery({ queryKey: ["session"], queryFn: getCurrentUser });
  const mustSignIn = isSignedOut(error);

  useEffect(() => {
    if (!mustSignIn) return;
    const { pathname, search } = window.location;
    const next = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    // A full page load, so nothing from the previous session stays in memory.
    window.location.replace(`/login${next}`);
  }, [mustSignIn]);

  if (mustSignIn || (!user && !error)) {
    return <div className="mx-auto w-full max-w-3xl p-6"><LoadingRows rows={6} /></div>;
  }
  if (!user) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <ErrorState error={new Error("Workly could not be reached. Check your connection.")} onRetry={() => void refetch()} />
      </main>
    );
  }
  return <CurrentUserContext value={user}>{children}</CurrentUserContext>;
}

export function useCurrentUser(): CurrentUser {
  const user = use(CurrentUserContext);
  if (!user) throw new Error("useCurrentUser must be used inside SessionProvider.");
  return user;
}

/** For showing and hiding controls. The API checks every permission again. */
export function usePermission(permission: Permission): boolean {
  return useCurrentUser().permissions.includes(permission);
}
