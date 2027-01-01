// Hooks for signing in and out, passwords, invitations and connected accounts.

import type { OAuthProvider, StartOAuthInput } from "@workly/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { type LinkKind, takeLinkToken } from "@/lib/link-token";
import * as session from "@/services/session.service";

import { useAppMutation } from "./use-app-mutation";

// These do not use useAppMutation: refreshing every query makes no sense while signing in or out.

/** Without a toast: the form shows the error next to the fields. */
export function useLogin() {
  return useMutation({ mutationFn: session.login });
}

export function useLogout() {
  return useMutation({
    mutationFn: session.logout,
    // A full page load clears the cached data of the person who signed out.
    onSuccess: () => window.location.replace("/login"),
    onError: (error) => toast.error(`You are still signed in. ${error.message}`),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: session.changePassword });
}

export function useRequestPasswordReset() {
  return useMutation({ mutationFn: session.requestPasswordReset });
}

export function useResetPassword() {
  return useMutation({ mutationFn: session.resetPassword });
}

export function useRequestSignUp() {
  return useMutation({ mutationFn: session.requestSignUp });
}

/** The sign-up link this page was opened with. Null without one. */
export function useSignUpPreview() {
  return useQuery({
    queryKey: ["sign-up-preview"],
    queryFn: async () => {
      const token = takeLinkToken("sign-up");
      return token ? { token, ...(await session.previewSignUp(token)) } : null;
    },
    // A form is open on top of it.
    refetchOnWindowFocus: false,
  });
}

export function useCompleteSignUp() {
  return useMutation({ mutationFn: session.completeSignUp });
}

/** What this installation offers. It only changes with a new deployment. */
export function useAuthOptions() {
  return useQuery({ queryKey: ["auth-options"], queryFn: session.getAuthOptions, staleTime: Infinity });
}

export function useUpdateCurrentUser() {
  return useAppMutation({ mutationFn: session.updateCurrentUser, successMessage: "Settings saved" });
}

export function useOAuthProviders() {
  return useQuery({ queryKey: ["oauth-providers"], queryFn: session.listOAuthProviders, staleTime: Infinity });
}

/** Leaves for the provider's website. "Back" there can restore this page as it was, still busy, so it starts afresh. */
function useLeaveForProvider<Input>(mutationFn: (input: Input) => Promise<{ url: string }>) {
  const mutation = useMutation({ mutationFn, onSuccess: ({ url }) => window.location.assign(url) });
  const { reset } = mutation;
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) reset();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [reset]);
  return mutation;
}

export function useStartOAuth() {
  return useLeaveForProvider(({ provider, ...input }: StartOAuthInput & { provider: OAuthProvider }) => session.startOAuth(provider, input));
}

export function useConnectAccount(provider: OAuthProvider) {
  return useLeaveForProvider((currentPassword: string | undefined) => session.connectAccount(provider, currentPassword));
}

export function useSignInMethods() {
  return useQuery({ queryKey: ["sign-in-methods"], queryFn: session.getSignInMethods });
}

export function useDisconnectAccount() {
  return useAppMutation({ mutationFn: session.disconnectAccount, successMessage: "Account disconnected" });
}

/** The token this page was opened with, or null. A query, because the address can only be read in the browser. */
export function useLinkToken(kind: LinkKind) {
  return useQuery({
    queryKey: ["link-token", kind],
    queryFn: () => takeLinkToken(kind),
    staleTime: Infinity,
    // Reads the address bar, so it also works offline.
    networkMode: "always",
  });
}

/** The invitation this page was opened with. Null without one. */
export function useInvitationPreview() {
  return useQuery({
    queryKey: ["invitation-preview"],
    queryFn: async () => {
      const token = takeLinkToken("invitation");
      return token ? { token, ...(await session.previewInvitation(token)) } : null;
    },
    // A form is open on top of it.
    refetchOnWindowFocus: false,
  });
}

export function useAcceptInvitation() {
  return useMutation({ mutationFn: session.acceptInvitation });
}
