// The way to Google or GitHub and back, with its cookie. The rules are in services/oauth.service.ts.

import {
  type ApiSuccessResponse,
  connectAccountInputSchema,
  type OAuthError,
  type OAuthProvider,
  oauthProviderSchema,
  type OAuthStart,
  type SignInMethods,
  startOAuthInputSchema,
} from "@workly/shared";
import { parseCookie } from "cookie";
import type { Request, Response } from "express";
import { z } from "zod";

import { OAUTH_COOKIE_NAME, OAUTH_LIFETIME_MS, SESSION_COOKIE_OPTIONS } from "../config/session.js";
import { getActor, getSessionToken } from "../middlewares/authenticate.js";
import { notFound } from "../services/authorization.service.js";
import * as oauthService from "../services/oauth.service.js";
import { authorizationUrl, availableProviders, fetchIdentity } from "../services/oauth-providers.service.js";
import { findActor } from "../services/session.service.js";
import { startSession } from "../utils/sign-in.js";
import { createToken, isSameToken } from "../utils/tokens.js";
import { toWebUrl } from "../utils/web-url.js";
import { parseInput } from "../validators/parse-input.js";

/** What the cookie remembers while the person is at the provider. It comes from a browser, so it is checked like input. */
const attemptSchema = z.object({
  provider: oauthProviderSchema,
  state: z.string().min(1),
  verifier: z.string().min(1),
  nonce: z.string().min(1),
  next: z.string(),
  startedAt: z.number(),
  invitationToken: z.string().optional(),
  /** Set when a signed-in person connects an account instead of signing in. */
  connectUserId: z.string().optional(),
});
type Attempt = z.infer<typeof attemptSchema>;

function providerOf(req: Request): OAuthProvider {
  const provider = oauthProviderSchema.safeParse(req.params.provider);
  if (!provider.success || !availableProviders.includes(provider.data)) throw notFound("Sign-in provider");
  return provider.data;
}

function begin(res: Response, provider: OAuthProvider, purpose: Pick<Attempt, "next" | "invitationToken" | "connectUserId">): OAuthStart {
  const secrets = { state: createToken(), verifier: createToken(), nonce: createToken() };
  const attempt: Attempt = { provider, ...secrets, ...purpose, startedAt: Date.now() };
  res.cookie(OAUTH_COOKIE_NAME, JSON.stringify(attempt), { ...SESSION_COOKIE_OPTIONS, maxAge: OAUTH_LIFETIME_MS });
  return { url: authorizationUrl(provider, secrets) };
}

export function listProviders(_req: Request, res: Response<ApiSuccessResponse<OAuthProvider[]>>): void {
  res.json({ data: availableProviders });
}

/** A POST, so another website cannot start it: `verifyOrigin` refuses requests that change something from elsewhere. */
export function start(req: Request, res: Response<ApiSuccessResponse<OAuthStart>>): void {
  const provider = providerOf(req);
  const { next = "/", invitationToken } = parseInput(startOAuthInputSchema, req.body);
  res.json({ data: begin(res, provider, { next, ...(invitationToken ? { invitationToken } : {}) }) });
}

export async function connect(req: Request, res: Response<ApiSuccessResponse<OAuthStart>>): Promise<void> {
  const provider = providerOf(req);
  const actor = getActor(req);
  await oauthService.assertMayConnect(actor, parseInput(connectAccountInputSchema, req.body).currentPassword);
  res.json({ data: begin(res, provider, { next: "/settings", connectUserId: actor.userId }) });
}

function readAttempt(req: Request): Attempt | null {
  try {
    const attempt = attemptSchema.parse(JSON.parse(parseCookie(req.headers.cookie ?? "")[OAUTH_COOKIE_NAME] ?? ""));
    const age = Date.now() - attempt.startedAt;
    return age >= 0 && age < OAUTH_LIFETIME_MS ? attempt : null;
  } catch {
    return null;
  }
}

const callbackQuerySchema = z.object({ state: z.string(), code: z.string().min(1).optional(), error: z.string().optional() });

/** Follows one attempt to its end. Throws an OAuthFailure for every expected refusal. */
async function finish(req: Request, res: Response, attempt: Attempt | null): Promise<void> {
  const query = callbackQuerySchema.safeParse(req.query);
  // Checked before anything else in the answer is believed, including that the person cancelled.
  if (!attempt || !query.success || attempt.provider !== req.params.provider || !isSameToken(attempt.state, query.data.state)) {
    throw new oauthService.OAuthFailure("failed");
  }
  const { code, error } = query.data;
  if (error) throw new oauthService.OAuthFailure(error === "access_denied" ? "cancelled" : "failed");
  if (!code) throw new oauthService.OAuthFailure("failed");

  const { provider } = attempt;
  if (attempt.connectUserId) {
    // The session is read again: someone may have signed out, or in as somebody else, in the meantime.
    const token = getSessionToken(req);
    const actor = token ? await findActor(token) : null;
    if (actor?.userId !== attempt.connectUserId) throw new oauthService.OAuthFailure("failed");
    await oauthService.connectIdentity(actor, provider, await fetchIdentity(provider, code, attempt));
    req.log.info({ userId: actor.userId, provider }, "Sign-in account connected");
    return;
  }

  const identity = await fetchIdentity(provider, code, attempt);
  const userId = attempt.invitationToken
    ? await oauthService.joinWithIdentity(provider, identity, attempt.invitationToken)
    : await oauthService.signInWithIdentity(provider, identity);
  await startSession(req, res, userId);
  req.log.info({ userId, method: provider, isNew: attempt.invitationToken !== undefined }, "Signed in");
}

/** The browser arrives here from the provider, so the answer is always a redirect to a page and never JSON. */
export async function callback(req: Request, res: Response): Promise<void> {
  const attempt = readAttempt(req);
  // Used up at once, whatever happens next: the same answer cannot be sent twice.
  res.clearCookie(OAUTH_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");

  let failure: OAuthError | undefined;
  try {
    await finish(req, res, attempt);
  } catch (error) {
    failure = error instanceof oauthService.OAuthFailure ? error.code : "failed";
    // Zod and network errors here describe the provider's answer, never a token or the code.
    req.log.warn({ provider: req.params.provider, reason: failure, err: error }, "OAuth sign-in failed");
  }

  const provider = oauthProviderSchema.safeParse(req.params.provider).data ?? "";
  if (attempt?.connectUserId) {
    res.redirect(toWebUrl("/settings", failure ? { error: failure, provider } : { connected: provider }));
    return;
  }
  // The web app opens `next`, after checking that it is one of its own pages.
  const next: Record<string, string> = attempt && attempt.next !== "/" ? { next: attempt.next } : {};
  if (!failure) res.redirect(toWebUrl("/login", { signedIn: provider, ...next }));
  else if (attempt?.invitationToken) res.redirect(toWebUrl("/invite", { error: failure, provider }));
  else res.redirect(toWebUrl("/login", { error: failure, provider, ...next }));
}

export async function signInMethods(req: Request, res: Response<ApiSuccessResponse<SignInMethods>>): Promise<void> {
  res.json({ data: await oauthService.getSignInMethods(getActor(req)) });
}

/** Works for a provider that is no longer configured, so an old connection can always be removed. */
export async function disconnect(req: Request, res: Response<ApiSuccessResponse<null>>): Promise<void> {
  const actor = getActor(req);
  const provider = parseInput(oauthProviderSchema, req.params.provider);
  await oauthService.disconnect(actor, provider);
  req.log.info({ userId: actor.userId, provider }, "Sign-in account disconnected");
  res.json({ data: null });
}
