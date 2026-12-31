// Shows how a sign-in at Google or GitHub ended, after the browser comes back.

"use client";

import { OAUTH_PROVIDER_NAMES } from "@workly/shared";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { Notice } from "@/components/shared/notice";
import { forgetInvitationToken } from "@/lib/invitation-token";
import { readOAuthResult, readProvider } from "@/lib/oauth-result";
import { getSafePath } from "@/lib/safe-path";

/** How a sign-in at Google or GitHub ended. After a success it opens the application. */
export function OAuthResult() {
  const params = useSearchParams();
  const signedInWith = readProvider(params.get("signedIn"));
  const next = params.get("next");

  useEffect(() => {
    if (!signedInWith) return;
    forgetInvitationToken();
    // The address could be forged, which opens a page and nothing more: only the session cookie gives access.
    window.location.replace(getSafePath(next));
  }, [signedInWith, next]);

  if (signedInWith) {
    return (
      <div data-success className="peer">
        <Notice tone="success">Signed in with {OAUTH_PROVIDER_NAMES[signedInWith]}. Opening Workly…</Notice>
      </div>
    );
  }
  const failure = readOAuthResult(params);
  return failure && <Notice tone={failure.isCancelled ? "neutral" : "error"} className="mb-4">{failure.message}</Notice>;
}
