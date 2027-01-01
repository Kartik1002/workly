# Setup and Deployment

How to configure Workly, prepare its database and run it on Vercel. The quick local start is in the [README](../README.md#getting-started).

## Environment variables

`server/.env.example` explains every variable. Never commit the copies.

**API (`server/.env`)**

| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection of the running API |
| `DIRECT_URL` | For migrations | Direct connection, used by the Prisma command line |
| `CORS_ORIGINS` | Yes | Addresses of the web app that may call the API. Locally `http://localhost:3000`. |
| `DATABASE_BRANCH` | For development | Name of the Neon branch. New migrations and the seed refuse to run on `production`. |
| `SEED_USER_PASSWORD` | For the seed | Password of all sample accounts, at least 12 characters |
| `STORAGE_BUCKET`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | For attachments | S3-compatible storage. Without it, everything else works and uploads answer 503. |
| `CRON_SECRET` | On Vercel | Lets the scheduler start the daily jobs |
| `COMPANY_SIGN_UP` | No | `off` closes the registration of new companies |
| `WEB_ORIGIN` | No | Address used in invitation links. Without it, the first of `CORS_ORIGINS`. |
| `PORT`, `LOG_LEVEL`, `TRUST_PROXY_HOPS`, `REMINDER_INTERVAL_MINUTES`, `TRASH_CLEANUP_INTERVAL_MINUTES` | No | Server settings with defaults |

**Web app (`client/.env.local`)**

| Variable | Needed | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Locally | Address of the API, `http://localhost:4000`. Leave it out on Vercel. |

## Database setup

**With the [Neon CLI](https://neon.com/docs/cli/install.md)**, use a development branch named `dev`:

```bash
neon link --org-id <your-org-id> --project-id <your-project-id> --branch dev
neon deploy
npm run db:use-branch
```

`neon deploy` creates the private bucket for attachments that `neon.ts` declares. `db:use-branch` copies the database and storage values into `server/.env`.

**Without the CLI**, copy the pooled and the direct connection string from **Connect** in the Neon console into `DATABASE_URL` and `DIRECT_URL`.

Then create the tables and add the sample companies:

```bash
npm run db:deploy
npm run db:seed
```

| Task | Command |
| --- | --- |
| Create a migration after changing `server/prisma/schema.prisma` | `npm run db:migrate` |
| Apply the existing migrations | `npm run db:deploy` |
| Switch the local API to another Neon branch | `neon checkout <branch>`, then `npm run db:use-branch` |

## Deploying to Vercel

The whole repository is **one Vercel project**. `vercel.json` describes the web app and the API as two [services](https://vercel.com/docs/services) behind one address: `/api` goes to Express, and everything else goes to Next.js. They share an address, so the session cookie needs no extra setup.

**1. Prepare the production database.** From the repository root:

```powershell
neon checkout production
neon deploy
```

This creates the bucket and writes the production values to `.env.local`, which Git ignores. Then create the tables and the first company. Close this PowerShell window afterwards, because it points at production.

```powershell
$env:DIRECT_URL = "the value of DATABASE_URL_UNPOOLED"
$env:DATABASE_URL = "the value of DATABASE_URL"
npm run db:deploy
npm run org:create
```

Go back to development with `neon checkout dev`.

**2. Create the Vercel project.** Import the repository and leave **Root Directory empty**, so that Vercel finds `vercel.json`. Separate projects for `client` and `server` would miss `packages/shared`. Do not set a build command, `NODE_ENV` or `NEXT_PUBLIC_API_URL`. Add these variables for the **Production** environment:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Pooled address of the production database |
| `CRON_SECRET` | At least 16 random letters and numbers |
| `STORAGE_BUCKET` | `attachments` |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | From `.env.local` in step 1 |
| `COMPANY_SIGN_UP` | Optional. `off` stops strangers from registering companies. |

**3. Deploy and check.** Push to `main`, open the [health checks](#health-checks-and-troubleshooting), sign in, create a task, and upload and download a file.

**Later releases:** run `npm run db:deploy` against production before pushing code that needs new migrations.

Good to know:

- Share the project's main address (**Settings, Domains**). For the address of a single deployment, Vercel may ask visitors to sign in to Vercel.
- The API takes its public address from Vercel. For a domain that Vercel does not report as the production domain, set `CORS_ORIGINS` to `https://your-domain`.
- Reminders and the trash clean-up run once a day, shortly after midnight UTC. What is due depends on each company's own time zone.
- The functions run in Singapore (`sin1`), next to the database. Change `regions` in `vercel.json` if the database moves.
- Preview deployments need a database of their own. Never give them the production one.
- The API also runs on any host that keeps Node.js running: build it with `npm run build -w @workly/shared` and `npm run build -w @workly/api`, then start `node server/dist/server.js`. It then runs the jobs itself, and needs `NODE_ENV=production`, `CORS_ORIGINS` and `TRUST_PROXY_HOPS`.

## Health checks and troubleshooting

| Address | What it checks |
| --- | --- |
| [`/status`](https://workly-khaki-nine.vercel.app/status) | Page that asks the API from the browser, and shows whether the API and the database answer |
| [`/api/v1/health/ready`](https://workly-khaki-nine.vercel.app/api/v1/health/ready) | Runs a small query. Answers 200 if the database is reachable, otherwise 503. |
| [`/api/v1/health`](https://workly-khaki-nine.vercel.app/api/v1/health) | Answers 200 while the API runs, without using the database |

Locally, the page is at <http://localhost:3000/status> and the API at <http://localhost:4000/api/v1/health/ready>.

| Problem | What to do |
| --- | --- |
| The API stops with "Invalid environment configuration" | The message names each missing or invalid variable. Compare `server/.env` with `server/.env.example`. |
| The database shows as unavailable | Check `DATABASE_URL`. The API log contains the underlying error. |
| The Vercel build cannot find `@workly/shared` | Root Directory must be empty. |
| Sign-in answers "Requests from this website are not allowed" | `CORS_ORIGINS` or `WEB_ORIGIN` was copied from a local file to Vercel. Remove it there. |
| Uploads answer 503 | The storage variables are missing. |
| "This is switched off in the shared demo" | The account belongs to a sample company. Register your own company. |
| `EBADENGINE` warnings during installation | Two packages used by ESLint ask for Node.js 22.18. Upgrading Node.js removes the warnings. |

## What Vercel does differently

| Topic | On Vercel | On a host that always runs |
| --- | --- | --- |
| Start of the API | `server/src/vercel.ts` | `server/src/server.ts` |
| Jobs | `schedules` in `vercel.json` call `/api/v1/jobs/...` once a day with `CRON_SECRET` | Timers in the process, every hour |
| `NODE_ENV`, public address, proxies | Filled in by `withHostDefaults` in `server/src/config/env.ts` | Set by hand |
| Rate limits | Counted in each instance, so looser | One count for one process |
| Request size | 4.5 MB at most, so attachments up to 4 MB | No limit from the host |

## Releasing a migration

1. In development, change `schema.prisma` and run `npm run db:migrate`. It refuses to run on `production`. Read the SQL, and commit it.
2. Before a release, create a Neon branch of `production` as a safety copy, and run the migration there first.
3. Run `npm run db:deploy` with `DIRECT_URL` of production set in that shell. It only applies missing migrations and never resets anything. A variable of the shell wins over `server/.env`.
4. Then push. `/health/ready` checks the connection, not the version of the schema, so the order matters.

A migration must also work with the version that is still running: add first, remove in a later release. There are no "down" migrations. If data is damaged, restore the safety copy.

## Logs, errors and monitoring

- The API writes one JSON line per request. Cookies, authorization headers and everything after "?" are left out. Vercel shows the lines in its runtime logs.
- Every error answer has a `requestId` that finds its log line. Unexpected errors have level 50.
- A failed job answers 500, so Vercel marks the run as failed. Every run can be repeated safely.
- Set an uptime check on `/api/v1/health/ready`.
- **Missing:** no error tracking service is connected, and errors in people's browsers are not reported anywhere.

## Going back

Promote the previous deployment in Vercel. Both applications go back together. The database does not.
