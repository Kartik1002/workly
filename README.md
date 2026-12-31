<img src="assets/brand/workly-logo.svg" alt="Workly" height="48">

Project and team management for software companies.

**Status:** sign-in (password, Google, GitHub), invitations, roles, teams, projects and tasks work from screen to database, including comments, attachments, the board, calendar, notifications, dashboards and trash. There is a light and a dark theme. It is **not deployed yet**.

## Structure

```text
apps/client       Next.js frontend
apps/server       Express API, the only application that connects to the database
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
   cp apps/server/.env.example apps/server/.env
   cp apps/client/.env.example apps/client/.env.local
   ```

3. Connect a **development** branch of the Neon project. With the
   [Neon CLI](https://neon.com/docs/cli/install.md) signed in:

   ```bash
   neon link --org-id org-empty-pond-07591054 --project-id damp-resonance-05814621 --branch dev
   neon deploy
   npm run db:use-branch
   ```

   `neon deploy` creates the private bucket for attachments that `neon.ts` declares. The last command fills in the database
   and storage values in `apps/server/.env`. Without the CLI, copy the pooled and direct connection strings from **Connect** in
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

The seed gives every sample user the password in `SEED_USER_PASSWORD` (`apps/server/.env`), which you choose before
running it.

| Role | Email |
| --- | --- |
| Administrator | ava.lindqvist@northbeam.com |
| Project Manager | rohan.mehta@northbeam.com |
| Team Lead | lukas.weber@northbeam.com |
| Developer | diego.ramos@northbeam.com |
| Tester | priya.nair@northbeam.com |
| Viewer | hannah.cole@northbeam.com |
| Administrator of a second company | iris.novak@southgate.com |

The theme is chosen in the account menu at the top right. It follows the device until then.

The overview depends on the role: the Administrator, Project Manager and Team Lead see reports, the others their own work.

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

Then fill in `apps/server/.env` and restart the API:

| Variable | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google. Set both or neither. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From GitHub. Set both or neither. |
| `API_ORIGIN` | Public address of the API. Empty locally; required in production with a provider. |
| `WEB_ORIGIN` | Public address of the web app, one of `CORS_ORIGINS`. Empty means the first of them. |

The sample users and their emails are made up, but the `.com` domains can belong to real companies: never send mail to them, and never load
the sample data in production. To try it, sign in as the administrator, open
**Team Members**, choose **Invite**, enter your own email and open the link in a private window. Or sign in as any sample user and connect an account in
**Settings**.

Use separate clients for production, with `https://` addresses.

### Creating a real company

There is no public sign-up: administrators invite people on the Team page. For a new company, this command asks for the company and its first administrator, then shows a
generated password once:

```bash
npm run org:create
```

On a server without development packages, run `node dist/scripts/create-organization.js` in `apps/server`.

### Deploying

The web app is prepared for Vercel and the API for any host that runs Node.js all the time. Neither has been deployed yet.

1. **Domains.** Put both applications under one parent domain, such as `app.example.com` and `api.example.com`. Otherwise browsers will not send the session
   cookie. Run the API in the region of the database.
2. **Database.** Set `DIRECT_URL` of the production database in the shell or release job, and run `npm run db:deploy`. It applies missing migrations and never resets
   anything. Make a Neon branch as a safety copy first, and migrate before each release of the API. Never run the seed.
3. **API**, from the root of the repository:

   | Step | Command |
   | --- | --- |
   | Build | `npm ci --include=dev && npm run build -w @workly/shared && npm run build -w @workly/api` |
   | Start | `node apps/server/dist/server.js` |
   | Health checks | `/api/v1/health` (running) and `/api/v1/health/ready` (database answers) |
   | First company | `node apps/server/dist/scripts/create-organization.js` |

4. **Web app.** In Vercel, set the root directory to `apps/client` and `NEXT_PUBLIC_API_URL` to the API's address. `vercel.json` has the build command. Build again after changing the address.

Variables of the API. It checks them at the start and names what is wrong; `.env.example` explains each one.

| Variable | In production |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Required, secret. The pooled address. |
| `CORS_ORIGINS` | Required. The web app's address, without a slash at the end. |
| `TRUST_PROXY_HOPS` | Number of proxies in front of the API, usually `1` |
| `API_ORIGIN` | Required with Google or GitHub sign-in |
| `GOOGLE_*`, `GITHUB_*` | Optional, secret |
| `STORAGE_BUCKET`, `AWS_*` | Needed for attachments, secret. Use a private bucket. |
| `REMINDER_INTERVAL_MINUTES`, `TRASH_CLEANUP_INTERVAL_MINUTES` | `60`. Use `0` if the host has its own scheduler for `reminders:send` and `trash:clean`. |

Logs are JSON lines on standard output. No error tracking service is connected yet.

### Known limitations

- No email: invitation links are copied by hand, and administrators reset passwords.
- Projects can be archived, not deleted.
- Files are checked by type and size, not for viruses.
- Rate limits are counted in each process, so run one instance.
- Days begin and end in UTC for every company.
- The browser checks are not automated.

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
| `npm run trash:clean` | Remove expired tasks from the trash once. The API also does it every hour. |
| `npm run db:use-branch` | Point the API at the Neon branch chosen with `neon checkout` |
| `npm run test:db` | Test the API with the development database: rules, access, transactions. Takes about 20 minutes and removes its own data. |
| `npm run db:studio` | Browse the database |

## Troubleshooting

- **Google shows `redirect_uri_mismatch`, or GitHub says the redirect URI is not associated with the application:** the registered address
  must match exactly, including port and path.
- **No Google or GitHub button:** the API has no credentials for it. Restart it after changing `apps/server/.env`.
- **The API stops with "Invalid environment configuration":** the message names each missing or invalid
  variable. Compare `apps/server/.env` with `.env.example`.
- **The database shows as unavailable:** check `DATABASE_URL`. The API log contains the underlying error.
- **`EBADENGINE` warnings during install:** two packages used by ESLint ask for Node.js 22.18. They work on
  22.16. Upgrading Node.js removes the warnings.
