// Turns the result codes of a Google or GitHub sign-in into sentences.

import { OAUTH_PROVIDER_NAMES, type OAuthError, oauthErrorSchema, type OAuthProvider, oauthProviderSchema } from "@workly/shared";

const MESSAGES: Record<OAuthError, (provider: string) => string> = {
  cancelled: (provider) => `You cancelled signing in with ${provider}.`,
  failed: (provider) => `Signing in with ${provider} did not work, or took too long. Please try again.`,
  email_unverified: (provider) => `${provider} did not share a verified email address. Verify your email at ${provider}, then try again.`,
  no_account: (provider) => `There is no active Workly account for the email of this ${provider} account. Ask your administrator for an invitation.`,
  confirm_with_password: (provider) => `To protect your account, sign in with your password first. Then connect ${provider} in Settings.`,
  already_linked: (provider) => `A ${provider} account is already connected to you.`,
  linked_elsewhere: (provider) => `This ${provider} account already belongs to another Workly account.`,
  invitation_invalid: () => "This invitation has expired or was already used. Ask your administrator for a new one.",
  invitation_email: (provider) => `This ${provider} account has another email than your invitation. Use the matching account, or choose a password.`,
};

/** The API sends people back with a result in the address. Anyone can write an address, so only known values count. */
export function readOAuthResult(params: Pick<URLSearchParams, "get">): { isCancelled: boolean; message: string } | null {
  const error = oauthErrorSchema.safeParse(params.get("error"));
  if (!error.success) return null;
  const provider = readProvider(params.get("provider"));
  return { isCancelled: error.data === "cancelled", message: MESSAGES[error.data](provider ? OAUTH_PROVIDER_NAMES[provider] : "this provider") };
}

export function readProvider(value: string | null): OAuthProvider | undefined {
  return oauthProviderSchema.safeParse(value).data;
}
