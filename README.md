<img src="assets/brand/workly-logo.svg" alt="Workly" height="48">

Project and team management for software companies.

**Status:** sign-in (password, Google, GitHub), invitations, roles, teams, projects and tasks work from screen to database, including comments, attachments, the board, calendar and trash.
The dashboards are an interactive prototype on sample data held in the browser.

## Structure

```text
apps/web          Next.js frontend
apps/api          Express API, the only application that connects to the database
packages/shared   Types, constants and Zod schemas used by both
```

## Setup

You need Node.js 22.13 or later (24 LTS recommended), npm 10 or later, and a free
[Neon](https://neon.com) project.

1. Install dependencies from the repository root:

   ```bash
   npm install
   ```

2. Create the environment files:

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

3. Connect a **development** branch of the Neon project. With the
   [Neon CLI](https://neon.com/docs/cli/install.md) signed in:

   ```bash
   neon link --org-id org-empty-pond-07591054 --project-id damp-resonance-05814621 --branch dev
   neon deploy
   npm run db:use-branch
   ```

   `neon deploy` creates the private bucket for attachments that `neon.ts` declares. The last command fills in the database
   and storage values in `apps/api/.env`. Without the CLI, copy the pooled and direct connection strings from **Connect** in
   the Neon console, and use any S3-compatible bucket. Without a bucket everything else works, and uploads answer 503.

   If the database is new, create the tables and add sample data:

   ```bash
   npm run db:deploy
   npm run db:seed
   ```

4. Start everything:

   ```bash
   npm run dev
   ```

| Address | What it is |
| --- | --- |
| http://localhost:3000 | The application |
| http://localhost:3000/status | Shows whether the browser, API and database are connected |
| http://localhost:4000/api/v1/health | API is running |
| http://localhost:4000/api/v1/health/ready | API can reach the database (503 if not) |

### Signing in

The seed gives every sample user the password in `SEED_USER_PASSWORD` (`apps/api/.env`), which you choose before
running it.

| Role | Email |
| --- | --- |
| Administrator | ava.lindqvist@northbeam.example |
| Project Manager | rohan.mehta@northbeam.example |
| Team Lead | lukas.weber@northbeam.example |
| Developer | diego.ramos@northbeam.example |
| Tester | priya.nair@northbeam.example |
| Viewer | hannah.cole@northbeam.example |
| Administrator of a second company | iris.novak@southgate.example |

Employees, projects and tasks are real. The overview still shows sample data in the browser, so work created
in the app does not appear there.

### Google and GitHub sign-in (optional)

Without credentials the buttons are hidden and everything else works. Create your own, and never commit them.

**Google**, in the [Google Cloud console](https://console.cloud.google.com/auth/clients):

1. Choose or create a project and fill in the consent screen. While it is in testing, add the Google accounts you will use as test users.
2. Create an OAuth client of the type **Web application**.
3. Add this authorised redirect URI: `http://localhost:4000/api/v1/auth/oauth/google/callback`

**GitHub**, under [Settings, Developer settings, OAuth Apps](https://github.com/settings/developers):

1. Create an OAuth app with the homepage `http://localhost:3000`.
2. Use this callback URL: `http://localhost:4000/api/v1/auth/oauth/github/callback`
3. Generate a client secret.

Then fill in `apps/api/.env` and restart the API:

| Variable | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google. Set both or neither. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From GitHub. Set both or neither. |
| `API_ORIGIN` | Public address of the API. Empty locally; required in production with a provider. |
| `WEB_ORIGIN` | Public address of the web app, one of `CORS_ORIGINS`. Empty means the first of them. |

The sample users have invented emails, so no real account matches them. To try it, sign in as the administrator, open
**Team Members**, choose **Invite**, enter your own email and open the link in a private window. Or sign in as any sample user and connect an account in
**Settings**.

Use separate clients for production, with `https://` addresses.

### Creating a real company

There is no public sign-up: administrators invite people on the Team page. For a new company, this command asks for the company and its first administrator, then shows a
generated password once:

```bash
npm run org:create
```

On a server without development packages, run `node dist/scripts/create-organization.js` in `apps/api`.

### Deploying

- Put both applications under one parent domain, such as `app.example.com` and `api.example.com`. Otherwise
  browsers will not send the session cookie.
- Set `NODE_ENV=production`, the frontend's address in `CORS_ORIGINS`, `TRUST_PROXY_HOPS` for your host, and `API_ORIGIN` if you use
  Google or GitHub sign-in.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run everything in watch mode |
| `npm run dev:api` / `npm run dev:web` | Run one application |
| `npm run check` | Type check, lint, test and build everything |
| `npm run db:migrate` | Create and apply a migration in development |
| `npm run db:deploy` | Apply existing migrations in production |
| `npm run db:seed` | Add two sample companies to an empty development database. Safe to run again. |
| `npm run reminders:send` | Send deadline reminders once, for hosts with their own scheduler. The API also does it every hour. |
| `npm run db:use-branch` | Point the API at the Neon branch chosen with `neon checkout` |
| `npm run test:db` | Test constraints, sessions and roles on the development branch. Removes its own data. |
| `npm run db:studio` | Browse the database |

## Troubleshooting

- **Google shows `redirect_uri_mismatch`, or GitHub says the redirect URI is not associated with the application:** the registered address
  must match exactly, including port and path.
- **No Google or GitHub button:** the API has no credentials for it. Restart it after changing `apps/api/.env`.
- **The API stops with "Invalid environment configuration":** the message names each missing or invalid
  variable. Compare `apps/api/.env` with `.env.example`.
- **The database shows as unavailable:** check `DATABASE_URL`. The API log contains the underlying error.
- **`EBADENGINE` warnings during install:** two packages used by ESLint ask for Node.js 22.18. They work on
  22.16. Upgrading Node.js removes the warnings.
