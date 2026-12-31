// Tests Google and GitHub sign-in with stand-ins for both providers.

import { randomUUID } from "node:crypto";

import type { CreatedInvitation, RoleKey, SignInMethods } from "@workly/shared";
import request, { type Response } from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  // Before the application reads its settings. Never real credentials: the providers are replaced below.
  for (const provider of ["GOOGLE", "GITHUB"]) {
    process.env[`${provider}_CLIENT_ID`] = `${provider}-id`;
    process.env[`${provider}_CLIENT_SECRET`] = `${provider}-secret`;
  }
  process.env.API_ORIGIN = "http://localhost:4000";
  process.env.CORS_ORIGINS = process.env.WEB_ORIGIN = "http://localhost:3000";
});

import { OAUTH_COOKIE_NAME, SESSION_COOKIE_NAME } from "../../src/config/session.js";
import { prisma } from "../../src/database/prisma.js";
import { pkceChallenge } from "../../src/utils/tokens.js";
import { app, createTestCompany, PASSWORD, signIn } from "./test-company.js";

type Provider = "google" | "github";
type Company = Awaited<ReturnType<typeof createTestCompany>>;

/** Who is signed in at the pretended provider. */
interface Person {
  id: string;
  email?: string;
  verified?: boolean;
  /** Google Workspace. */
  hd?: string;
  /** Instead of `email`, for GitHub. */
  emails?: { email: string; primary: boolean; verified: boolean }[];
}

let company: Company;
let admin: { id: string; email: string; cookie: string };
/** Requests that reached a provider. */
let requests: { url: string; body: URLSearchParams | undefined }[] = [];
let person: Person;
/** What was asked for in the first step, which the provider remembers with the code. */
let authorization: URLSearchParams;
let breakProvider = false;

const json = (body: unknown, status = 200) => Promise.resolve(new globalThis.Response(JSON.stringify(body), { status }));

function pretendProvider(input: string | URL | Request, init?: RequestInit): Promise<globalThis.Response> {
  const url = input instanceof Request ? input.url : String(input);
  const body = init?.body instanceof URLSearchParams ? init.body : undefined;
  requests.push({ url, body });
  if (breakProvider) return json({ message: "down" }, 503);

  const isTokenRequest = url === "https://oauth2.googleapis.com/token" || url === "https://github.com/login/oauth/access_token";
  if (isTokenRequest) {
    // Like the real ones: the verifier has to match the challenge from the first step.
    const isValid = body?.get("code") === "good-code" && pkceChallenge(body.get("code_verifier") ?? "") === authorization.get("code_challenge");
    if (url.includes("github")) return json(isValid ? { access_token: "gh-token" } : { error: "bad_verification_code" });
    if (!isValid) return json({ error: "invalid_grant" }, 400);
    const claims = {
      iss: "https://accounts.google.com",
      aud: "GOOGLE-id",
      exp: Date.now() / 1000 + 600,
      nonce: authorization.get("nonce"),
      sub: person.id,
      email: person.email,
      email_verified: person.verified ?? true,
      hd: person.hd,
    };
    return json({ id_token: `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`, access_token: "g-token" });
  }
  if (url === "https://api.github.com/user") return json({ id: Number(person.id), role: "ADMIN" });
  if (url === "https://api.github.com/user/emails") {
    return json(person.emails ?? (person.email ? [{ email: person.email, primary: true, verified: person.verified ?? true }] : []));
  }
  throw new Error(`Unexpected request to ${url}`);
}

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(pretendProvider));
  company = await createTestCompany();
  const user = await company.addUser("ADMIN", "boss");
  admin = { ...user, cookie: await signIn(user.email) };
}, 60_000);
beforeEach(() => {
  requests = [];
  breakProvider = false;
});
afterAll(async () => {
  await company.remove();
  await prisma.$disconnect();
  vi.unstubAllGlobals();
}, 60_000);

const newId = () => String(Math.floor(Math.random() * 1e12) + 1);
const newEmail = (domain = "test.example") => `p-${randomUUID().slice(0, 12)}@${domain}`;
const cookieFrom = (response: Response, name: string) =>
  response
    .get("Set-Cookie")
    ?.find((cookie) => cookie.startsWith(`${name}=`) && !cookie.startsWith(`${name}=;`))
    ?.split(";")[0];

/** The first step. Returns the browser's cookie and remembers what the provider was asked. */
async function begin(path: string, body: object = {}, cookie = ""): Promise<string> {
  const response = await request(app).post(`/api/v1/auth/${path}`).set("Cookie", cookie).send(body);
  expect(response.status, response.text).toBe(200);
  authorization = new URL((response.body as { data: { url: string } }).data.url).searchParams;
  const attempt = cookieFrom(response, OAUTH_COOKIE_NAME);
  if (!attempt) throw new Error("Starting did not set a cookie.");
  return attempt;
}

const comeBack = (provider: Provider, query: Record<string, string>, cookie = "") =>
  request(app).get(`/api/v1/auth/oauth/${provider}/callback`).query(query).set("Cookie", cookie);
const goodAnswer = () => ({ state: authorization.get("state") ?? "", code: "good-code" });

/** Where the person ended, and their session if there is one. */
function resultOf(response: Response) {
  expect(response.status).toBe(302);
  const url = new URL(response.get("Location") ?? "");
  expect(url.origin).toBe("http://localhost:3000");
  return { page: url.pathname, ...Object.fromEntries(url.searchParams), session: cookieFrom(response, SESSION_COOKIE_NAME) };
}

async function signInWith(provider: Provider, who: Person, body: object = {}) {
  person = who;
  const cookie = await begin(`oauth/${provider}/start`, body);
  return resultOf(await comeBack(provider, goodAnswer(), cookie));
}

async function connect(provider: Provider, who: Person, session: string, body: object = { currentPassword: PASSWORD }) {
  person = who;
  const cookie = await begin(`sign-in-methods/${provider}`, body, session);
  return resultOf(await comeBack(provider, goodAnswer(), `${cookie}; ${session}`));
}

async function whoIs(session: string | undefined): Promise<{ id: string; role: string }> {
  const response = await request(app).get("/api/v1/auth/me").set("Cookie", session ?? "").expect(200);
  const { id, role } = (response.body as { data: { id: string; role: { key: string } } }).data;
  return { id, role: role.key };
}

async function addUser(role: RoleKey = "DEVELOPER", domain?: string) {
  const { id } = await company.addUser(role, `user-${randomUUID().slice(0, 8)}`);
  const email = newEmail(domain);
  await prisma.user.update({ where: { id }, data: { email } });
  return { id, email };
}

async function invite(email: string, role: RoleKey = "TESTER") {
  const response = await request(app)
    .post("/api/v1/invitations")
    .set("Cookie", admin.cookie)
    .send({ name: "New Person", email, jobTitle: "Tester", roleId: company.roleIds[role] });
  expect(response.status, response.text).toBe(201);
  const { invitation, link } = (response.body as { data: CreatedInvitation }).data;
  return { id: invitation.id, token: new URL(link).hash.slice(1), link };
}

const linksOf = (userId: string) => prisma.oAuthAccount.count({ where: { userId } });
const usersWith = (email: string) => prisma.user.count({ where: { email } });

describe("starting", () => {
  it("lists the providers and refuses unknown ones", async () => {
    const response = await request(app).get("/api/v1/auth/oauth/providers").expect(200);
    expect(response.body).toEqual({ data: ["google", "github"] });
    await request(app).post("/api/v1/auth/oauth/facebook/start").send({}).expect(404);
  });

  it("keeps the secrets in an HttpOnly cookie and sends only the challenge", async () => {
    const response = await request(app).post("/api/v1/auth/oauth/google/start").send({}).expect(200);
    const header = response.get("Set-Cookie")?.[0] ?? "";
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
    const attempt = JSON.parse(decodeURIComponent(header.split(";")[0]?.split("=")[1] ?? "")) as { state: string; verifier: string };
    const { url } = (response.body as { data: { url: string } }).data;
    expect(url).not.toContain(attempt.verifier);
    expect(url).not.toContain("GOOGLE-secret");
    expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
      state: attempt.state,
      code_challenge: pkceChallenge(attempt.verifier),
      code_challenge_method: "S256",
      redirect_uri: "http://localhost:4000/api/v1/auth/oauth/google/callback",
    });
  });

  it("cannot be started by another website", async () => {
    await request(app).post("/api/v1/auth/oauth/google/start").set("Origin", "https://evil.example").send({}).expect(403);
  });
});

describe("signing in", () => {
  it("links a Gmail address to its user once, then recognises the account by its ID", async () => {
    const user = await addUser("TEAM_LEAD", "gmail.com");
    const id = newId();
    const first = await signInWith("google", { id, email: user.email.toUpperCase() }, { next: "/tasks?view=board" });
    expect(first).toMatchObject({ page: "/login", signedIn: "google", next: "/tasks?view=board" });
    expect(await whoIs(first.session)).toEqual({ id: user.id, role: "TEAM_LEAD" });

    // The email at Google changed and now even belongs to somebody else here.
    const other = await addUser("ADMIN", "gmail.com");
    const second = await signInWith("google", { id, email: other.email });
    expect((await whoIs(second.session)).id).toBe(user.id);
    expect(await linksOf(user.id)).toBe(1);
    expect(await linksOf(other.id)).toBe(0);
  });

  it("links a Google Workspace address", async () => {
    const user = await addUser();
    const result = await signInWith("google", { id: newId(), email: user.email, hd: "test.example" });
    expect((await whoIs(result.session)).id).toBe(user.id);
  });

  it.each(["google", "github"] as const)("asks for the password first when %s cannot prove the mailbox", async (provider) => {
    const user = await addUser();
    const result = await signInWith(provider, { id: newId(), email: user.email });
    expect(result).toMatchObject({ page: "/login", error: "confirm_with_password", session: undefined });
    expect(await linksOf(user.id)).toBe(0);
  });

  it("does not replace a connected Google account by another one with the same email", async () => {
    const user = await addUser("DEVELOPER", "gmail.com");
    await signInWith("google", { id: newId(), email: user.email });
    const result = await signInWith("google", { id: newId(), email: user.email });
    expect(result).toMatchObject({ error: "confirm_with_password", session: undefined });
  });

  it.each([
    ["google", { email: undefined }],
    ["google", { email: newEmail("gmail.com"), verified: false }],
    ["github", { emails: [] }],
    ["github", { email: newEmail(), verified: false }],
  ] as [Provider, Partial<Person>][])("refuses %s without a verified email: %o", async (provider, details) => {
    if (details.email) await prisma.user.update({ where: { id: (await addUser()).id }, data: { email: details.email } });
    expect(await signInWith(provider, { id: newId(), ...details })).toMatchObject({ error: "email_unverified", session: undefined });
  });

  it("never creates an account without an invitation", async () => {
    const email = newEmail("gmail.com");
    expect(await signInWith("google", { id: newId(), email })).toMatchObject({ error: "no_account", session: undefined });
    expect(await usersWith(email)).toBe(0);
  });

  it("refuses deactivated people, connected or not, like unknown ones", async () => {
    const user = await addUser("DEVELOPER", "gmail.com");
    const id = newId();
    await signInWith("google", { id, email: user.email });
    await prisma.user.update({ where: { id: user.id }, data: { deactivatedAt: new Date() } });
    expect(await signInWith("google", { id, email: user.email })).toMatchObject({ error: "no_account", session: undefined });
    expect(await signInWith("google", { id: newId(), email: user.email })).toMatchObject({ error: "no_account" });
  });

  it("creates one link when the same person arrives twice at once", async () => {
    const user = await addUser("DEVELOPER", "gmail.com");
    person = { id: newId(), email: user.email };
    const cookie = await begin("oauth/google/start");
    const results = await Promise.all([comeBack("google", goodAnswer(), cookie), comeBack("google", goodAnswer(), cookie)]);
    expect(results.map(resultOf).some((result) => result.session)).toBe(true);
    expect(await linksOf(user.id)).toBe(1);
  });
});

describe("the way back", () => {
  const refused = async (provider: Provider, change: (answer: Record<string, string>) => Record<string, string>, useCookie = true) => {
    const user = await addUser("DEVELOPER", "gmail.com");
    person = { id: newId(), email: user.email };
    const cookie = await begin("oauth/google/start");
    return resultOf(await comeBack(provider, change(goodAnswer()), useCookie ? cookie : ""));
  };

  it.each<[string, Provider, (answer: Record<string, string>) => Record<string, string>, boolean]>([
    ["a wrong state", "google", (answer) => ({ ...answer, state: "guessed" }), true],
    ["no state", "google", () => ({ code: "good-code" }), true],
    ["no code", "google", ({ state = "" }) => ({ state }), true],
    ["no cookie, as in a forged link", "google", (answer) => answer, false],
    ["the other provider", "github", (answer) => answer, true],
    ["a forged cancellation", "google", () => ({ error: "access_denied", state: "guessed" }), true],
  ])("is refused with %s, before asking the provider", async (_name, provider, change, useCookie) => {
    expect(await refused(provider, change, useCookie)).toMatchObject({ page: "/login", error: "failed", session: undefined });
    expect(requests).toEqual([]);
  });

  it("is refused with a code the provider does not accept", async () => {
    expect(await refused("google", (answer) => ({ ...answer, code: "stolen" }))).toMatchObject({ error: "failed", session: undefined });
    person = { id: newId(), email: newEmail() };
    const cookie = await begin("oauth/github/start");
    // GitHub answers 200 with an error inside.
    expect(resultOf(await comeBack("github", { ...goodAnswer(), code: "stolen" }, cookie))).toMatchObject({ error: "failed" });
  });

  it("is refused after ten minutes", async () => {
    const cookie = await begin("oauth/google/start");
    vi.setSystemTime(Date.now() + 11 * 60_000);
    try {
      expect(resultOf(await comeBack("google", goodAnswer(), cookie))).toMatchObject({ error: "failed" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a cancellation and a provider that is down, and uses the cookie up", async () => {
    const cookie = await begin("oauth/github/start", { next: "/team" });
    const response = await comeBack("github", { error: "access_denied", state: goodAnswer().state }, cookie);
    expect(resultOf(response)).toMatchObject({ page: "/login", error: "cancelled", provider: "github", next: "/team" });
    expect(response.get("Set-Cookie")?.join()).toContain(`${OAUTH_COOKIE_NAME}=;`);

    breakProvider = true;
    expect(await signInWith("google", { id: newId() })).toMatchObject({ error: "failed", session: undefined });
  });
});

describe("invitations", () => {
  it("creates the account with the invited role, whatever the provider says", async () => {
    const email = newEmail();
    const { token, link } = await invite(email, "TESTER");
    expect(link.startsWith("http://localhost:3000/invite#")).toBe(true);
    const id = newId();
    const result = await signInWith("github", { id, email }, { invitationToken: token });
    expect(result).toMatchObject({ page: "/login", signedIn: "github" });
    expect((await whoIs(result.session)).role).toBe("TESTER");
    const select = { id: true, organizationId: true, passwordHash: true, createdById: true };
    const user = await prisma.user.findUniqueOrThrow({ where: { email }, select });
    expect(user).toMatchObject({ organizationId: company.organizationId, passwordHash: null, createdById: admin.id });

    // Works once. Afterwards the account signs in without it.
    expect(await signInWith("github", { id: newId(), email }, { invitationToken: token })).toMatchObject({ page: "/invite", error: "invitation_invalid" });
    expect((await whoIs((await signInWith("github", { id, email })).session)).id).toBe(user.id);
  });

  it("accepts a verified email that is not the main one, and refuses other people", async () => {
    const email = newEmail();
    const { token } = await invite(email);
    expect(await signInWith("google", { id: newId(), email: newEmail("gmail.com") }, { invitationToken: token })).toMatchObject({
      page: "/invite",
      error: "invitation_email",
      session: undefined,
    });
    const unverified = [{ email: newEmail(), primary: true, verified: true }, { email, primary: false, verified: false }];
    expect(await signInWith("github", { id: newId(), emails: unverified }, { invitationToken: token })).toMatchObject({ error: "invitation_email" });
    const verified = unverified.map((item) => ({ ...item, verified: true }));
    expect((await signInWith("github", { id: newId(), emails: verified }, { invitationToken: token })).session).toBeDefined();
  });

  it("refuses expired and revoked ones, and those of a deactivated sender", async () => {
    const email = newEmail();
    const preview = (token: string) => request(app).post("/api/v1/auth/invitation/preview").send({ token });
    const expired = await invite(email);
    await prisma.invitation.update({ where: { id: expired.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await signInWith("google", { id: newId(), email }, { invitationToken: expired.token })).toMatchObject({ error: "invitation_invalid" });

    const replaced = await invite(email);
    const current = await invite(email);
    await preview(replaced.token).expect(404);
    const shown = await preview(current.token).expect(200);
    expect((shown.body as { data: unknown }).data).toMatchObject({ email, role: "TESTER" });

    const sender = await addUser("ADMIN");
    await prisma.invitation.update({ where: { id: current.id }, data: { invitedById: sender.id } });
    await prisma.user.update({ where: { id: sender.id }, data: { deactivatedAt: new Date() } });
    await preview(current.token).expect(404);

    await request(app).delete(`/api/v1/invitations/${current.id}`).set("Cookie", admin.cookie).expect(200);
    await request(app).delete(`/api/v1/invitations/${current.id}`).set("Cookie", admin.cookie).expect(404);
  });

  it("can be accepted with a password, once, even twice at the same moment", async () => {
    const email = newEmail();
    const { token } = await invite(email);
    const accept = () => request(app).post("/api/v1/auth/invitation/accept").send({ token, password: PASSWORD });
    const responses = await Promise.all([accept(), accept()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 404]);
    await signIn(email);
    expect(await usersWith(email)).toBe(1);
  });

  it("stores only a hash of the token", async () => {
    const { id, token } = await invite(newEmail());
    expect(JSON.stringify(await prisma.invitation.findUnique({ where: { id } }))).not.toContain(token);
  });

  it("refuses an email that has an account already", async () => {
    const user = await addUser();
    const body = { name: "Copy", email: user.email.toUpperCase(), jobTitle: "Copy", roleId: company.roleIds.VIEWER };
    await request(app).post("/api/v1/invitations").set("Cookie", admin.cookie).send(body).expect(409);
  });

  it("is only for people who manage users, in their own company", async () => {
    const developer = await addUser();
    const cookie = await signIn(developer.email);
    const { id } = await invite(newEmail());
    const body = { name: "Friend", email: newEmail(), jobTitle: "Friend", roleId: company.roleIds.ADMIN };
    await request(app).post("/api/v1/invitations").send(body).expect(401);
    await request(app).post("/api/v1/invitations").set("Cookie", cookie).send(body).expect(403);
    await request(app).get("/api/v1/invitations").set("Cookie", cookie).expect(403);
    await request(app).delete(`/api/v1/invitations/${id}`).set("Cookie", cookie).expect(403);

    const otherCompany = await createTestCompany();
    try {
      const outsider = await signIn((await otherCompany.addUser("ADMIN")).email);
      await request(app).delete(`/api/v1/invitations/${id}`).set("Cookie", outsider).expect(404);
      const list = await request(app).get("/api/v1/invitations").set("Cookie", outsider).expect(200);
      expect(list.body).toEqual({ data: [] });
      // A role of the other company.
      await request(app).post("/api/v1/invitations").set("Cookie", outsider).send(body).expect(400);
    } finally {
      await otherCompany.remove();
    }
  });
});

describe("connected accounts", () => {
  const methods = async (cookie: string) => {
    const response = await request(app).get("/api/v1/auth/sign-in-methods").set("Cookie", cookie).expect(200);
    return (response.body as { data: SignInMethods }).data;
  };
  const disconnect = (cookie: string, provider: Provider) => request(app).delete(`/api/v1/auth/sign-in-methods/${provider}`).set("Cookie", cookie);

  it("connects both providers to one person, also with other emails, after the password", async () => {
    const user = await addUser("VIEWER");
    const cookie = await signIn(user.email);
    await request(app).post("/api/v1/auth/sign-in-methods/github").send({ currentPassword: PASSWORD }).expect(401);
    await request(app).post("/api/v1/auth/sign-in-methods/github").set("Cookie", cookie).send({}).expect(400);
    await request(app).post("/api/v1/auth/sign-in-methods/github").set("Cookie", cookie).send({ currentPassword: "wrong" }).expect(400);

    const github = { id: newId(), email: newEmail() };
    expect(await connect("github", github, cookie)).toMatchObject({ page: "/settings", connected: "github" });
    expect(await connect("google", { id: newId(), email: user.email }, cookie)).toMatchObject({ connected: "google" });
    expect(await methods(cookie)).toMatchObject({
      hasPassword: true,
      connected: [{ provider: "google" }, { provider: "github", email: github.email }],
    });
    expect(await whoIs((await signInWith("github", github)).session)).toEqual({ id: user.id, role: "VIEWER" });
  });

  it("refuses an account that belongs to someone else, or a second one", async () => {
    const [first, second] = [await addUser(), await addUser()];
    const [firstCookie, secondCookie] = [await signIn(first.email), await signIn(second.email)];
    const account = { id: newId(), email: newEmail() };
    await connect("github", account, firstCookie);
    expect(await connect("github", account, secondCookie)).toMatchObject({ page: "/settings", error: "linked_elsewhere" });
    expect(await connect("github", { id: newId(), email: newEmail() }, firstCookie)).toMatchObject({ error: "already_linked" });
    expect(await linksOf(second.id)).toBe(0);
  });

  it("does not connect to whoever else is signed in when the person comes back", async () => {
    const [first, second] = [await addUser(), await addUser()];
    person = { id: newId(), email: newEmail() };
    const attempt = await begin("sign-in-methods/github", { currentPassword: PASSWORD }, await signIn(first.email));
    for (const session of ["", await signIn(second.email)]) {
      expect(resultOf(await comeBack("github", goodAnswer(), `${attempt}; ${session}`))).toMatchObject({ page: "/settings", error: "failed" });
    }
    expect((await linksOf(first.id)) + (await linksOf(second.id))).toBe(0);
  });

  it("disconnects, but never the only way to sign in", async () => {
    const email = newEmail();
    const { token } = await invite(email);
    const { session = "" } = await signInWith("github", { id: newId(), email }, { invitationToken: token });
    await disconnect(session, "github").expect(409);
    // Without a password there is nothing to ask for.
    expect(await connect("google", { id: newId(), email }, session, {})).toMatchObject({ connected: "google" });
    const results = await Promise.all([disconnect(session, "github"), disconnect(session, "google")]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it("is reset when an administrator sets a new password", async () => {
    const user = await addUser();
    const account = { id: newId(), email: newEmail() };
    await connect("github", account, await signIn(user.email));
    const password = "another good password";
    await request(app).patch(`/api/v1/users/${user.id}`).set("Cookie", admin.cookie).send({ password }).expect(200);
    expect(await linksOf(user.id)).toBe(0);
    expect(await signInWith("github", account)).toMatchObject({ error: "no_account", session: undefined });
  });
});
