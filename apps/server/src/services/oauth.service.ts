import type { OAuthError, OAuthProvider, SignInMethods } from "@workly/shared";

import { type Db, prisma } from "../database/prisma.js";
import type { OAuthProvider as ProviderKey } from "../generated/prisma/enums.js";
import type { Actor } from "../types/actor.js";
import { invalidField } from "../utils/app-error.js";
import { isUniqueViolation } from "../utils/prisma-errors.js";
import { notFound } from "./authorization.service.js";
import { acceptInvitation, findInvitation } from "./invitations.service.js";
import { availableProviders, type ExternalIdentity } from "./oauth-providers.service.js";
import { verifyPassword } from "./password.service.js";
import { conflict } from "./project-change.service.js";

/** Decides which Workly account an external identity belongs to. It never reads or sets a role. */

const KEYS: Record<OAuthProvider, ProviderKey> = { google: "GOOGLE", github: "GITHUB" };
const NAMES: Record<ProviderKey, OAuthProvider> = { GOOGLE: "google", GITHUB: "github" };

/** An expected end of a sign-in. The code goes to the web app, which has the words for it. */
export class OAuthFailure extends Error {
  constructor(readonly code: OAuthError) {
    super(`OAuth sign-in refused: ${code}`);
    this.name = "OAuthFailure";
  }
}

async function link(db: Db, userId: string, provider: OAuthProvider, identity: ExternalIdentity, email: string): Promise<void> {
  await db.oAuthAccount.create({
    data: { userId, provider: KEYS[provider], providerAccountId: identity.accountId, email },
    select: { id: true },
  });
}

function findLinkedUser(provider: OAuthProvider, identity: ExternalIdentity) {
  return prisma.oAuthAccount.findUnique({
    where: { provider_providerAccountId: { provider: KEYS[provider], providerAccountId: identity.accountId } },
    select: { user: { select: { id: true, deactivatedAt: true } } },
  });
}

/** Two callbacks at the same moment can both find no link. The unique keys let only one of them create it. */
async function withoutDuplicates<Result>(action: () => Promise<Result>): Promise<Result> {
  try {
    return await action();
  } catch (error) {
    throw isUniqueViolation(error) ? new OAuthFailure("failed") : error;
  }
}

/** Returns the user to sign in, or throws an OAuthFailure. */
export async function signInWithIdentity(provider: OAuthProvider, identity: ExternalIdentity): Promise<string> {
  const linked = await findLinkedUser(provider, identity);
  if (linked) {
    if (linked.user.deactivatedAt) throw new OAuthFailure("no_account");
    return linked.user.id;
  }

  const [mainEmail] = identity.emails;
  if (!mainEmail) throw new OAuthFailure("email_unverified");
  // Only the main email: guessing between several matches could open the wrong account.
  const user = await prisma.user.findUnique({
    where: { email: mainEmail },
    select: { id: true, deactivatedAt: true, oauthAccounts: { where: { provider: KEYS[provider] }, select: { id: true } } },
  });
  // The same answer for both, like a wrong password. An outsider learns nothing about another person's email here.
  if (!user || user.deactivatedAt) throw new OAuthFailure("no_account");
  // Another account of this provider is connected already. Replacing it is the person's decision, in Settings.
  if (!identity.isAuthoritative || user.oauthAccounts.length > 0) throw new OAuthFailure("confirm_with_password");
  await withoutDuplicates(() => link(prisma, user.id, provider, identity, mainEmail));
  return user.id;
}

/** Joins a company. The invitation decides the company and the role, the provider only proves the email. */
export async function joinWithIdentity(provider: OAuthProvider, identity: ExternalIdentity, token: string): Promise<string> {
  const invitation = await findInvitation(token);
  if (!invitation) throw new OAuthFailure("invitation_invalid");
  if (identity.emails.length === 0) throw new OAuthFailure("email_unverified");
  const invited = invitation.email.toLowerCase();
  if (!identity.emails.includes(invited)) throw new OAuthFailure("invitation_email");
  if (await findLinkedUser(provider, identity)) throw new OAuthFailure("linked_elsewhere");

  const userId = await withoutDuplicates(() =>
    acceptInvitation(token, null, (tx, id) => link(tx, id, provider, identity, invited)),
  );
  if (!userId) throw new OAuthFailure("invitation_invalid");
  return userId;
}

/** For someone who is signed in. The emails may differ: many people use a private address at GitHub. */
export async function connectIdentity(actor: Actor, provider: OAuthProvider, identity: ExternalIdentity): Promise<void> {
  const linked = await findLinkedUser(provider, identity);
  if (linked) throw new OAuthFailure(linked.user.id === actor.userId ? "already_linked" : "linked_elsewhere");
  const [email] = identity.emails;
  if (!email) throw new OAuthFailure("email_unverified");
  const where = { userId_provider: { userId: actor.userId, provider: KEYS[provider] } };
  if (await prisma.oAuthAccount.findUnique({ where, select: { id: true } })) throw new OAuthFailure("already_linked");
  await withoutDuplicates(() => link(prisma, actor.userId, provider, identity, email));
}

// ---------- Settings ----------

export async function getSignInMethods(actor: Actor): Promise<SignInMethods> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: actor.userId },
    select: {
      passwordHash: true,
      oauthAccounts: { select: { provider: true, email: true, createdAt: true }, orderBy: { provider: "asc" } },
    },
  });
  return {
    hasPassword: user.passwordHash !== null,
    available: availableProviders,
    connected: user.oauthAccounts.map(({ provider, email, createdAt }) => ({
      provider: NAMES[provider],
      email,
      connectedAt: createdAt.toISOString(),
    })),
  };
}

/** A new way to sign in outlives the session, so an unlocked computer must not be enough to add one. */
export async function assertMayConnect(actor: Actor, currentPassword: string | undefined): Promise<void> {
  const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { passwordHash: true } });
  if (passwordHash && !(await verifyPassword(passwordHash, currentPassword ?? ""))) {
    throw invalidField("currentPassword", "This is not your current password");
  }
}

export async function disconnect(actor: Actor, provider: OAuthProvider): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Two requests at the same moment could otherwise remove both remaining methods.
    await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${actor.userId}::uuid FOR UPDATE`;
    const user = await tx.user.findUniqueOrThrow({
      where: { id: actor.userId },
      select: { passwordHash: true, oauthAccounts: { select: { id: true, provider: true } } },
    });
    const account = user.oauthAccounts.find((item) => item.provider === KEYS[provider]);
    if (!account) throw notFound("Connected account");
    if (!user.passwordHash && user.oauthAccounts.length === 1) {
      throw conflict("This is your only way to sign in. Connect another account or ask your administrator for a password first");
    }
    await tx.oAuthAccount.delete({ where: { id: account.id } });
  });
}
