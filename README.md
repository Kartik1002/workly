<p align="center">
  <img src="assets/brand/workly-logo.svg" alt="Workly" height="56">
</p>

<p align="center">
  <a href="https://workly-khaki-nine.vercel.app/"><strong>Live demo</strong></a> ·
  <a href="#demo-credentials">Demo credentials</a> ·
  <a href="#architecture-overview">Architecture</a> ·
  <a href="#getting-started">Getting started</a>
</p>

A full-stack project and team management platform designed for software companies to organize teams, manage projects, track tasks, and collaborate efficiently through a centralized workspace.

Many companies share one installation, and each sees only its own data. Access is controlled by roles, which the API enforces on every request.

## Live Demo

| | |
| --- | --- |
| **Application** | <https://workly-khaki-nine.vercel.app/> |
| **System status** | <https://workly-khaki-nine.vercel.app/status> |
| **Hosting** | Vercel (web app and API), Neon (PostgreSQL and file storage) |

Use the demo accounts below, or [register your own company](https://workly-khaki-nine.vercel.app/signup) to try everything as its administrator.

## Screenshots

Screenshots will be added to `docs/screenshots/`:

| Screen | File |
| --- | --- |
| Dashboard | `dashboard.png` |
| Projects | `projects.png` |
| Kanban board | `kanban-board.png` |
| Calendar | `calendar.png` |
| Team management | `team-management.png` |
| Task details | `task-details.png` |

<!--
When the files exist, replace the table above with:

| Dashboard | Projects |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Projects](docs/screenshots/projects.png) |
| **Kanban board** | **Calendar** |
| ![Kanban board](docs/screenshots/kanban-board.png) | ![Calendar](docs/screenshots/calendar.png) |
| **Team management** | **Task details** |
| ![Team management](docs/screenshots/team-management.png) | ![Task details](docs/screenshots/task-details.png) |
-->

## Demo Credentials

| Role | Email |
| --- | --- |
| Administrator | ava.lindqvist@northbeam.com |
| Project Manager | rohan.mehta@northbeam.com |
| Team Lead | lukas.weber@northbeam.com |
| Developer | diego.ramos@northbeam.com |
| Tester | priya.nair@northbeam.com |
| Viewer | hannah.cole@northbeam.com |
| Administrator (Indian Company) | ananya.krishnan@kaveritechworks.com |
| Project Manager (Indian Company) | vikram.deshpande@kaveritechworks.com |
| Developer (Indian Company) | sneha.patil@kaveritechworks.com |
| Administrator (Small Company) | iris.novak@southgate.com |

**Password for all accounts:** `[DEMO_PASSWORD]`

These are shared sample accounts for exploring how each role works. The people and companies are made up, so please never send mail to these addresses.

- **You can** create, edit, assign, move and comment on tasks, and log time, as far as the role allows.
- **Deleting is limited** to two tasks and two comments a day in each demo company, counted for all visitors together. Deleted tasks can be restored from the trash; deleted comments are gone.
- **The API refuses** changes to passwords, accounts, roles, settings, projects and teams, as well as file uploads and every other deletion, such as milestones, features, subtasks or permanent deletion.
- Other visitors see what you write, so do not enter personal or confidential information.

Sign in as the Administrator and then as the Developer or Viewer to see how menus, dashboards and actions differ.

## Key Features

| Area | What it does |
| --- | --- |
| **Authentication** | Email and password, with Argon2id hashes and server-side sessions in an HTTP-only cookie |
| **Companies** | Registration creates a company with its own roles and its first administrator. Name and time zone can be changed in Settings. |
| **Role-based access** | Six roles built from 23 permissions. Administrators can change what each role may do. |
| **Team members** | Profiles, skills, departments, workload, and one-time invitation links that the administrator passes on |
| **Projects** | Members, milestones, features, deadlines with their history, progress and archiving |
| **Tasks** | Assignee, reviewer, collaborators, priority, estimates, subtasks, filters, search and a full activity log |
| **Kanban board** | Drag and drop between statuses, limited to the moves that the person's role allows |
| **Dependencies** | "Blocked by" links between tasks. Loops are refused, and a blocked task cannot be completed. |
| **Time tracking** | Time entries on tasks, compared with estimates in reports |
| **Comments and files** | Comments with mentions. Private attachments up to 4 MB, opened through short-lived signed links. |
| **Calendar** | Tasks by due date, month by month |
| **Notifications** | Assignments, mentions, changed dates, finished work, and reminders for due and overdue tasks |
| **Dashboards** | Progress and workload reports for managers, and a personal overview for everyone else |
| **Live updates** | Open pages show other people's changes within about ten seconds |
| **Search and export** | Search across tasks, projects and people with `Ctrl+K`. CSV export of tasks, projects, people and time. |
| **Trash** | Deleted tasks can be restored for 15 or 30 days, with their comments and files |
| **Themes** | Light and dark. Follows the device until one is chosen. |

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form, Recharts, dnd-kit |
| **Backend** | Node.js 22, Express 5, TypeScript, Zod, Pino, Helmet |
| **Database** | PostgreSQL on Neon, Prisma 7 |
| **File storage** | S3-compatible private bucket (Neon Object Storage) |
| **Testing** | Vitest, Supertest |
| **Deployment** | Vercel |

## Architecture Overview

```mermaid
flowchart LR
  Browser["Browser"]
  subgraph Vercel["One Vercel project, one address"]
    Web["client<br/>Next.js"]
    API["server<br/>Express API"]
  end
  DB[("Neon<br/>PostgreSQL")]
  Files[("S3-compatible<br/>private bucket")]

  Browser -->|"pages"| Web
  Browser -->|"/api/v1, JSON and session cookie"| API
  API -->|"Prisma"| DB
  API -->|"stores files, signs links"| Files
  Browser -->|"signed link"| Files
```

- **The Express API is the only application that connects to the database.** All business rules live there. The web app shows data and calls the API from the browser.
- **Requests pass through layers:** route, controller, service, database. Zod validates every input, and one error handler gives every error the same shape.
- **Access is checked twice:** the route checks the permission, and the service checks that the person can reach the record. Records of another company answer 404.
- **Changes are transactions.** A change, its activity entry and its notifications are saved together or not at all.
- **The shared package** holds the Zod schemas that validate requests in the API and forms in the browser, so both follow the same rules.

## Repository Structure

```text
workly/
├── client/             Next.js frontend
│   └── src/            app (pages), features, components, hooks, services
├── server/             Express API
│   ├── prisma/         Schema, migrations and sample data
│   ├── src/            routes, controllers, services, policies, middlewares
│   └── tests/          Unit tests, and database tests in tests/database
├── packages/shared/    Types, constants and Zod schemas used by both
├── scripts/            Switches the local API to another Neon branch
├── neon.ts             Declares the storage bucket of each Neon branch
└── vercel.json         Services, routing and daily jobs on Vercel
```

## Getting Started

**You need** Node.js 22 (22.13 or later), npm 10 or later, and a free [Neon](https://neon.com) project.

1. Clone the repository and open its folder. Then install the dependencies:

   ```bash
   npm install
   ```

2. Create the environment files:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env.local
   ```

3. Fill in `server/.env` ([Environment Variables](#environment-variables)) and prepare the database ([Database Setup and Migrations](#database-setup-and-migrations)).

4. Start the web app and the API together:

   ```bash
   npm run dev
   ```

5. Open <http://localhost:3000>. Sign in with a demo email and your `SEED_USER_PASSWORD`, or register a company at `/signup`.

The sample companies are protected locally too. To try settings, projects or uploads, register a company of your own.

## Environment Variables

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

## Database Setup and Migrations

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

## Available NPM Scripts

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start everything in watch mode |
| `npm run dev:api`, `npm run dev:web` | Start one application |
| `npm run build` | Build everything |
| `npm run check` | Type check, lint, test and build everything |
| `npm run typecheck`, `npm run lint`, `npm run test` | Run one of these checks |
| `npm run test:db` | Test the API against the development database. Takes about 20 minutes and removes its own data. |
| `npm run db:generate`, `npm run db:validate` | Generate the Prisma client, or check the schema |
| `npm run db:migrate`, `npm run db:deploy` | Create a migration, or apply existing ones |
| `npm run db:seed` | Add the sample companies that are missing. Safe to run again. |
| `npm run db:use-branch` | Point the API at the Neon branch that is checked out |
| `npm run db:studio` | Browse the database |
| `npm run org:create` | Create a company and its administrator from the command line. Shows a generated password once. |
| `npm run reminders:send` | Send deadline reminders once |
| `npm run trash:clean` | Remove expired tasks from the trash once |

## Production Deployment on Vercel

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

## Health Checks and Troubleshooting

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

## Known Limitations

- No email is sent. Administrators pass on invitation links and set forgotten passwords, and the address of a newly registered company is not verified.
- Projects can be archived, not deleted.
- Attachments can be at most 4 MB, because Vercel refuses requests above 4.5 MB. They are checked by type and size, not for viruses.
- Rate limits are counted in each process. Vercel can run several, so the limits are looser there.
- Live updates work by asking every ten seconds. This also keeps the database awake while someone has Workly open.
- An export holds at most 5,000 rows.
- What visitors change in the demo companies is not reset automatically.
- Browser tests are not automated, and no error tracking service is connected.

## Future Improvements

None of these exist yet:

- Continuous integration that runs `npm run check` on every pull request
- Automated browser tests for the main workflows
- Error tracking and uptime alerts
- A shared store for rate limits
- A scheduled reset of the demo companies
