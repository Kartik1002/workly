<img src="assets/brand/workly-logo.svg" alt="Workly" height="48">

Project and team management for software companies.

**Status:** sign-in (password, Google, GitHub), invitations, roles, teams, projects and tasks work from screen to database, including comments, attachments, dependencies between tasks, time tracking, CSV export, the board, calendar, notifications, live updates, dashboards and trash. There is a light and a dark theme. Both applications deploy to one Vercel project.

## Structure

```text
client       Next.js frontend
server       Express API, the only application that connects to the database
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
   cp server/.env.example server/.env
   cp client/.env.example client/.env.local
   ```

3. Connect a **development** branch of the Neon project. With the
   [Neon CLI](https://neon.com/docs/cli/install.md) signed in:

   ```bash
   neon link --org-id org-empty-pond-07591054 --project-id damp-resonance-05814621 --branch dev
   neon deploy
   npm run db:use-branch
   ```

   `neon deploy` creates the private bucket for attachments that `neon.ts` declares. The last command fills in the database
   and storage values in `server/.env`. Without the CLI, copy the pooled and direct connection strings from **Connect** in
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

The seed gives every sample user the password in `SEED_USER_PASSWORD` (`server/.env`), which you choose before
running it.

| Role | Email |
| --- | --- |
| Administrator | ava.lindqvist@northbeam.com |
| Project Manager | rohan.mehta@northbeam.com |
| Team Lead | lukas.weber@northbeam.com |
| Developer | diego.ramos@northbeam.com |
| Tester | priya.nair@northbeam.com |
| Viewer | hannah.cole@northbeam.com |
| Administrator of an Indian company | ananya.krishnan@kaveritechworks.com |
| Project Manager there | vikram.deshpande@kaveritechworks.com |
| Developer there | sneha.patil@kaveritechworks.com |
| Administrator of a small company | iris.novak@southgate.com |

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

Then fill in `server/.env` and restart the API:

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

With email set up (see "Email" below), anyone can register a company at `/signup`: they enter their address, open the link in the message, and name the company.
`COMPANY_SIGN_UP=off` closes that page. Everyone else joins through an invitation from the Team page.

Without email, this command asks for the company and its first administrator, then shows a
generated password once:

```bash
npm run org:create
```

On a server without development packages, run `node dist/scripts/create-organization.js` in `server`.

### Deploying to Vercel

Both applications run in one Vercel project, at one address: `/api` goes to Express and everything else to Next.js. `vercel.json` describes them as two
[services](https://vercel.com/docs/services), so there is nothing to configure twice, and the session cookie works without a domain of your own.

**1. Prepare the production database.** With the Neon CLI, from the root of the repository:

```powershell
neon checkout production
neon deploy
```

This creates the private bucket for attachments and writes the production values to `.env.local` in the root, which Git ignores. Then create the tables and the first
company. Close this PowerShell window afterwards, because it points at production:

```powershell
$env:DIRECT_URL = "the value of DATABASE_URL_UNPOOLED"
$env:DATABASE_URL = "the value of DATABASE_URL"
npm run db:deploy
npm run org:create
```

`db:deploy` only applies missing migrations. Never run the seed against production. Go back to development with `neon checkout dev`.

**2. Set up the project in Vercel.** Import the repository and leave **Root Directory** empty, so that Vercel finds `vercel.json`. Do not make separate projects for
`client` and `server`: each would miss `packages/shared`, and the build stops with "Cannot find module '@workly/shared'". Do not set a build command or
`NEXT_PUBLIC_API_URL`. Add these variables for the **Production** environment only:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Required. The pooled address of the production database. |
| `CRON_SECRET` | Required for the daily jobs. At least 16 random letters and numbers. |
| `STORAGE_BUCKET` | `attachments`. This and the next row are needed for attachments. |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | From `.env.local` in step 1 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Optional, for email. See "Email" below. |
| `COMPANY_SIGN_UP` | Optional. `off` stops strangers from registering companies, which use your database and storage. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional. Use separate clients for production. |

Do not set `NODE_ENV`: the API uses production settings on Vercel by itself, and the build needs the development packages. The API also takes its public address from
Vercel. If you use a domain that Vercel does not report as the project's production domain, set `CORS_ORIGINS` and `API_ORIGIN` to `https://your-domain`.

**3. Deploy and check.** Push to `main`. Then open `/status` and `/api/v1/health/ready`, sign in, create a task, and upload and download a file. For Google and GitHub,
register `https://your-address/api/v1/auth/oauth/google/callback` and `.../github/callback`.

**Later releases:** apply new migrations with `npm run db:deploy` before pushing the code that needs them.

Good to know:

- Share the project's main address (**Settings, Domains** in Vercel). The long address of a single deployment also works, but Vercel may ask visitors to sign in to
  Vercel there, and Google and GitHub sign-in only works at the main one.
- Do not copy `CORS_ORIGINS`, `API_ORIGIN` or `WEB_ORIGIN` from `server/.env` to Vercel: they name your own computer, and sign-in then answers "Requests from this website are not allowed".
- Reminders and the trash clean-up run once a day, shortly after midnight UTC (`schedules` in `vercel.json`). What is due is judged by each company's own
  time zone, which administrators choose in Settings.
- The functions run in Singapore (`sin1`), next to the database. Change `regions` if the database moves.
- Preview deployments have no database settings, so their API does not start. Give them a database of their own if you need them, never the production one.
- Logs are JSON lines in Vercel's runtime logs. No error tracking service is connected yet.
- The API also runs on any host that keeps Node.js running: build it with `npm run build -w @workly/api` and start `node server/dist/server.js`. Then it runs the jobs itself,
  and needs `NODE_ENV`, `CORS_ORIGINS`, `API_ORIGIN` and `TRUST_PROXY_HOPS`. `server/.env.example` explains each variable.

### Email

Workly sends invitations, links for forgotten passwords and new companies, and notifications to everyone who has not turned them off in Settings. Any SMTP server works.

| Variable | [Resend](https://resend.com/docs/send-with-smtp) | Gmail |
| --- | --- | --- |
| `SMTP_HOST` | `smtp.resend.com` | `smtp.gmail.com` |
| `SMTP_PORT`, `SMTP_SECURE` | `465`, `true` | `465`, `true` |
| `SMTP_USER` | `resend` | your address |
| `SMTP_PASSWORD` | an API key with sending access | an [app password](https://myaccount.google.com/apppasswords) |
| `EMAIL_FROM` | `Workly <no-reply@your-domain.com>` | `Workly <your address>` |

With Resend, first verify a domain that you own. Until then only the sender `onboarding@resend.dev` works, and only to the address of your own Resend account.
Put the values in `server/.env`, and in Vercel for production. Then send yourself a message: `npm run email:test -- you@your-domain.com`.

- Without `SMTP_HOST`, development prints each message in the terminal. Production sends none: invitation links
  are copied by hand, administrators set forgotten passwords, and nobody can register a company.
- Sample accounts never get email, because some of their domains belong to real companies.
- Notifications are sent after the change was saved. What fails is tried again with the next change or daily job, five times at most.

### Known limitations

- Projects can be archived, not deleted.
- Files are checked by type and size, not for viruses.
- Rate limits are counted in each process. Vercel can run several, so the limits are looser there.
- Attachments can be at most 4 MB, because Vercel refuses requests above 4.5 MB.
- Open pages ask for changes every 10 seconds, so news can take that long to appear. Asking also keeps the database awake, and counts as
  function calls on Vercel, while someone has Workly open in front of them.
- An export holds at most 5,000 rows.
- The browser checks are not automated.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run everything in watch mode |
| `npm run dev:api` / `npm run dev:web` | Run one application |
| `npm run check` | Type check, lint, test and build everything |
| `npm run db:migrate` | Create and apply a migration in development |
| `npm run db:deploy` | Apply existing migrations in production |
| `npm run db:seed` | Add the three sample companies that the development database does not have yet. Safe to run again. |
| `npm run reminders:send` | Send deadline reminders once, for hosts with their own scheduler. The API also does it every hour. |
| `npm run email:test -- you@your-domain.com` | Send one real message, to check the mail settings |
| `npm run trash:clean` | Remove expired tasks from the trash once. The API also does it every hour. |
| `npm run db:use-branch` | Point the API at the Neon branch chosen with `neon checkout` |
| `npm run test:db` | Test the API with the development database: rules, access, transactions. Takes about 20 minutes and removes its own data. |
| `npm run db:studio` | Browse the database |

## Troubleshooting

- **Google shows `redirect_uri_mismatch`, or GitHub says the redirect URI is not associated with the application:** the registered address
  must match exactly, including port and path.
- **No Google or GitHub button:** the API has no credentials for it. Restart it after changing `server/.env`.
- **The API stops with "Invalid environment configuration":** the message names each missing or invalid
  variable. Compare `server/.env` with `.env.example`.
- **The database shows as unavailable:** check `DATABASE_URL`. The API log contains the underlying error.
- **`EBADENGINE` warnings during install:** two packages used by ESLint ask for Node.js 22.18. They work on
  22.16. Upgrading Node.js removes the warnings.
