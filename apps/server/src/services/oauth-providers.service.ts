import type { OAuthProvider } from "@workly/shared";
import { z } from "zod";

import { env } from "../config/env.js";
import { pkceChallenge } from "../utils/tokens.js";

/** Everything that differs between Google and GitHub. Nothing here touches the database or knows about roles. */

const REQUEST_TIMEOUT_MS = 10_000;

/** One sign-in attempt. The secrets stay in the browser's HttpOnly cookie until the provider answers. */
export interface OAuthSecrets {
  state: string;
  verifier: string;
  nonce: string;
}

/** What a provider confirmed about a person. */
export interface ExternalIdentity {
  /** Permanent at the provider. */
  accountId: string;
  /** Emails the provider has verified, the main one first. Empty when they are private or unverified. */
  emails: string[];
  /**
   * The provider runs these mailboxes, so the person owns the first email today. Otherwise the provider only checked it at
   * some time in the past, and the mailbox may since belong to someone else.
   */
  isAuthoritative: boolean;
}

interface Credentials {
  clientId: string;
  clientSecret: string;
}

interface Provider {
  credentials: Credentials | null;
  authorizeUrl: string;
  tokenUrl: string;
  /** Extra parameters of the first step. */
  authorizeParams: (secrets: OAuthSecrets) => Record<string, string>;
  readIdentity: (tokens: Record<string, unknown>, secrets: OAuthSecrets, credentials: Credentials) => Promise<ExternalIdentity>;
}

function credentials(clientId: string | undefined, clientSecret: string | undefined): Credentials | null {
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

async function requestJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), redirect: "error" });
  // The body is left out of the error: it could contain a token.
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.json();
}

// ---------- Google (OpenID Connect) ----------

const googleClaimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1).max(255),
  email: z.email().max(254).optional(),
  // Google documents a boolean, and shows the text "true" in one example.
  email_verified: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
  hd: z.string().optional(),
});

export function readGoogleIdentity(idToken: string, clientId: string, nonce: string): ExternalIdentity {
  // The signature is not checked. The token came straight from Google over HTTPS in answer to our secret, which OpenID
  // Connect Core 3.1.3.7 accepts instead. Never use this for a token that arrives through a browser.
  const payload = idToken.split(".")[1] ?? "";
  const claims = googleClaimsSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  if (claims.aud !== clientId) throw new Error("The ID token is for another application");
  if (claims.exp * 1000 <= Date.now()) throw new Error("The ID token has expired");
  if (claims.nonce !== nonce) throw new Error("The ID token belongs to another sign-in");

  const isVerified = claims.email_verified === true || claims.email_verified === "true";
  const email = isVerified ? claims.email?.toLowerCase() : undefined;
  return {
    accountId: claims.sub,
    emails: email ? [email] : [],
    // https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
    isAuthoritative: email !== undefined && (email.endsWith("@gmail.com") || Boolean(claims.hd)),
  };
}

const google: Provider = {
  credentials: credentials(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET),
  authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  // The account chooser matters on shared computers, where Google would otherwise continue with whoever is signed in.
  authorizeParams: ({ nonce }) => ({ scope: "openid email", nonce, prompt: "select_account" }),
  readIdentity: ({ id_token: idToken }, { nonce }, { clientId }) =>
    Promise.resolve(readGoogleIdentity(z.string().parse(idToken), clientId, nonce)),
};

// ---------- GitHub (OAuth 2.0) ----------

const githubUserSchema = z.object({ id: z.number().int().positive() });
const githubEmailsSchema = z.array(z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }));

const github: Provider = {
  credentials: credentials(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET),
  authorizeUrl: "https://github.com/login/oauth/authorize",
  tokenUrl: "https://github.com/login/oauth/access_token",
  // The public profile needs no scope. `user:email` also returns emails that are hidden on the profile.
  authorizeParams: () => ({ scope: "user:email", prompt: "select_account", allow_signup: "false" }),
  readIdentity: async ({ access_token: accessToken }) => {
    const init = {
      headers: {
        Authorization: `Bearer ${z.string().min(1).parse(accessToken)}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2026-03-10",
        // GitHub refuses requests without one.
        "User-Agent": "oauth-client",
      },
    };
    const [user, emails] = await Promise.all([
      requestJson("https://api.github.com/user", init),
      requestJson("https://api.github.com/user/emails", init),
    ]);
    return {
      accountId: String(githubUserSchema.parse(user).id),
      emails: githubEmailsSchema
        .parse(emails)
        .filter(({ verified }) => verified)
        .sort((a, b) => Number(b.primary) - Number(a.primary))
        .map(({ email }) => email.toLowerCase()),
      // GitHub sent a message to the mailbox once. It does not run it.
      isAuthoritative: false,
    };
  },
};

const PROVIDERS: Record<OAuthProvider, Provider> = { google, github };

export const availableProviders = (Object.keys(PROVIDERS) as OAuthProvider[]).filter((name) => PROVIDERS[name].credentials);

/** Registered with the provider, which refuses any other address. */
const redirectUri = (name: OAuthProvider) => `${env.API_ORIGIN}/api/v1/auth/oauth/${name}/callback`;

export function authorizationUrl(name: OAuthProvider, secrets: OAuthSecrets): string {
  const { credentials: app, authorizeUrl, authorizeParams } = PROVIDERS[name];
  if (!app) throw new Error(`${name} is not configured`);
  const url = new URL(authorizeUrl);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: app.clientId,
    redirect_uri: redirectUri(name),
    state: secrets.state,
    code_challenge: pkceChallenge(secrets.verifier),
    code_challenge_method: "S256",
    ...authorizeParams(secrets),
  }).toString();
  return url.href;
}

/** Exchanges the code for the person's identity. The provider's tokens are not kept: Workly needs them only here. */
export async function fetchIdentity(name: OAuthProvider, code: string, secrets: OAuthSecrets): Promise<ExternalIdentity> {
  const { credentials: app, tokenUrl, readIdentity } = PROVIDERS[name];
  if (!app) throw new Error(`${name} is not configured`);
  const tokens = await requestJson(tokenUrl, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: app.clientId,
      client_secret: app.clientSecret,
      redirect_uri: redirectUri(name),
      code,
      code_verifier: secrets.verifier,
    }),
  });
  // GitHub reports a wrong or used code with status 200 and an `error`, so the token is then missing.
  return readIdentity(z.record(z.string(), z.unknown()).parse(tokens), secrets, app);
}
