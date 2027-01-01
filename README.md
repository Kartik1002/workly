<p align="center">
  <img src="assets/brand/workly-logo.svg" alt="Workly" height="56">
</p>

<p align="center">
  <a href="https://workly-khaki-nine.vercel.app/"><strong>Live demo</strong></a> ·
  <a href="#demo-credentials">Demo credentials</a> ·
  <a href="#things-to-try">Things to try</a> ·
  <a href="#architecture-overview">Architecture</a> ·
  <a href="#entity-relationship-diagram">Database</a> ·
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

Taken from the live demo, signed in as the administrator of Northbeam Studio.

| Dashboard | Projects |
| --- | --- |
| ![Dashboard with task numbers, charts and team workload](docs/screenshots/dashboard.png) | ![Projects with status, priority, progress and deadline](docs/screenshots/projects.png) |
| **Kanban board** | **Calendar** |
| ![Board with one column of task cards per status](docs/screenshots/kanban-board.png) | ![Calendar with tasks on their due dates](docs/screenshots/calendar.png) |
| **Team management** | **Task details** |
| ![Team members with department, role and skills](docs/screenshots/team-management.png) | ![Task with subtasks, dependencies, status and due date](docs/screenshots/task-details.png) |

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

**Password for all accounts:** `FllLslNl_huq0ERB`

These are shared sample accounts for exploring how each role works. The people and companies are made up, so please never send mail to these addresses.

- **You can** create, edit, assign, move and comment on tasks, and log time, as far as the role allows.
- **Deleting is limited** to two tasks and two comments a day in each demo company, counted for all visitors together. Deleted tasks can be restored from the trash; deleted comments are gone.
- **The API refuses** changes to passwords, accounts, roles, settings, projects and teams, as well as file uploads and every other deletion, such as milestones, features, subtasks or permanent deletion.
- Other visitors see what you write, so do not enter personal or confidential information.

Sign in as the Administrator and then as the Developer or Viewer to see how menus, dashboards and actions differ.

## Things to Try

**A five-minute tour: one task, three roles.** Use a normal and a private browser window to be signed in as two people at once. Changes appear in the other window within about ten seconds.

1. **Plan it.** Sign in as the Project Manager (Rohan). Create a task in *Atlas Banking Portal* with Diego as assignee and Priya as reviewer.
2. **Work on it.** Sign in as the Developer (Diego). Open the new notification, add a subtask, log time, mention Rohan in a comment, and move the task to *In Review*.
3. **Test it.** Sign in as the Tester (Priya). Move the task to *Testing*, and then to *Completed* or back to *In Progress*.
4. **Follow it.** Back as Rohan, read the task's activity log, which recorded every step.

**More to explore**

| Try this | Sign in as | What to notice |
| --- | --- | --- |
| Open the Overview | Administrator, then Developer | Managers see reports on progress and workload, everyone else a personal overview |
| Switch All Tasks to **Board** and drag a card | Project Manager, then Developer | Managers can move every card. Developers can move only their own work. |
| Add a "Blocked by" task, then try to complete the blocked one | Project Manager | It is refused until the other task is finished. Two tasks cannot block each other. |
| Press `Ctrl+K` and search for "payments" | Administrator | One search covers tasks, and also projects and people by name |
| Filter All Tasks and choose **Export CSV** | Project Manager | The file contains what the filters show |
| Open *CarePath Scheduling* and its **Deadlines** tab | Administrator | The old and the new date, with the reason for the change |
| Open **Time** | Project Manager, then Developer | Time of the whole team, or only your own |
| Delete a task and restore it from the **Trash** | Project Manager | It comes back with its comments. Two deletions a day are allowed in the demo. |
| Choose **Report a bug** | Tester | Testers can report bugs, but not create other tasks |
| Look around | Viewer | Everything is read-only, and the team list is missing from the menu |
| Compare two companies | Ava (Northbeam), then Iris (Southgate) | Neither can see the other's people, projects or tasks |
| Switch to the dark theme in the user menu | Anyone | Charts and the board change their colours too |

**With your own company.** [Register one](https://workly-khaki-nine.vercel.app/signup) to try what the shared demo does not allow: create and archive projects, plan milestones and features, upload files, invite people with a link, and change what each role may do.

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

**More details:** [Architecture](docs/ARCHITECTURE.md) · [API](docs/API-DESIGN.md) · [Database](docs/DATABASE-DESIGN.md) · [Setup and deployment](docs/DEPLOYMENT.md) · [Performance](docs/PERFORMANCE.md)

## Entity Relationship Diagram

The database has 30 tables. These two diagrams show the main ones with their most important columns.

**Companies, people and access**

```mermaid
erDiagram
  ORGANIZATION ||--o{ USER : employs
  ORGANIZATION ||--o{ ROLE : defines
  ORGANIZATION ||--o{ DEPARTMENT : has
  ORGANIZATION ||--o{ SKILL : lists
  ORGANIZATION ||--o{ INVITATION : sends
  ROLE ||--o{ USER : "is given to"
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : "is granted by"
  DEPARTMENT |o--o{ USER : groups
  USER ||--o{ USER_SKILL : has
  SKILL ||--o{ USER_SKILL : "is held by"
  USER ||--o{ SESSION : "signs in with"

  ORGANIZATION {
    uuid id PK
    string name
    string timeZone
    boolean isDemo
  }
  USER {
    uuid id PK
    uuid organizationId FK
    uuid roleId FK
    uuid departmentId FK "optional"
    string email UK
    string passwordHash
    datetime deactivatedAt
  }
  ROLE {
    uuid id PK
    uuid organizationId FK
    string key "unique per company"
  }
  PERMISSION {
    uuid id PK
    string key UK
  }
  ROLE_PERMISSION {
    uuid roleId PK, FK
    uuid permissionId PK, FK
  }
  SESSION {
    uuid id PK
    uuid userId FK
    string tokenHash UK
    datetime expiresAt
  }
```

**Projects and tasks**

```mermaid
erDiagram
  ORGANIZATION ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_MEMBER : has
  USER ||--o{ PROJECT_MEMBER : "joins as"
  PROJECT ||--o{ MILESTONE : plans
  PROJECT ||--o{ FEATURE : contains
  PROJECT ||--o{ TASK : contains
  MILESTONE |o--o{ FEATURE : groups
  MILESTONE |o--o{ TASK : groups
  FEATURE |o--o{ TASK : groups
  PROJECT_MEMBER |o--o{ TASK : "is assigned"
  TASK ||--o{ SUBTASK : "splits into"
  TASK ||--o{ TASK_DEPENDENCY : "blocks or is blocked"
  TASK ||--o{ TIME_ENTRY : records
  TASK ||--o{ COMMENT : has
  TASK ||--o{ ATTACHMENT : has
  PROJECT ||--o{ ACTIVITY : logs
  TASK |o--o{ ACTIVITY : logs
  PROJECT ||--o{ NOTIFICATION : causes
  USER ||--o{ NOTIFICATION : receives

  PROJECT {
    uuid id PK
    uuid organizationId FK
    uuid managerId FK
    string key "unique per company"
    enum status
    date endDate
    datetime archivedAt
  }
  PROJECT_MEMBER {
    uuid projectId PK, FK
    uuid userId PK, FK
    enum role
    int allocationPercent
  }
  TASK {
    uuid id PK
    uuid projectId FK
    uuid assigneeId FK "optional"
    uuid reviewerId FK "optional"
    uuid milestoneId FK "optional"
    uuid featureId FK "optional"
    int number "unique per project"
    enum status
    enum priority
    date dueDate
    datetime deletedAt "set while in the trash"
  }
  TASK_DEPENDENCY {
    uuid taskId PK, FK
    uuid blockerId PK, FK
  }
  TIME_ENTRY {
    uuid id PK
    uuid taskId FK
    uuid userId FK
    int minutes
    date workedOn
  }
```

- **Companies stay apart in the database too.** Foreign keys such as a person's role or a project's member include the company, so they cannot point at another company's record.
- **Assignees and reviewers must belong to the project**, because tasks refer to the project's members and not directly to people.
- **Not shown:** profile pictures, password resets, pending registrations, collaborators, mentions, status and deadline history, and files waiting to be deleted. The full schema is in [`schema.prisma`](server/prisma/schema.prisma).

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

**You need** Node.js 22 (22.13 or later), npm 10 or later, and a PostgreSQL database. A free [Neon](https://neon.com) project works well and can also store the attachments.

1. Clone the repository and install the dependencies:

   ```bash
   git clone https://github.com/Kartik1002/workly.git
   cd workly
   npm install
   ```

2. Create the environment files and fill in `server/.env` ([sample below](#environment-variables)):

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env.local
   ```

3. Create the tables and add the sample companies:

   ```bash
   npm run db:deploy
   npm run db:seed
   ```

4. Start the web app and the API together:

   ```bash
   npm run dev
   ```

5. Open <http://localhost:3000>. Sign in with a demo email and your `SEED_USER_PASSWORD`, or register a company at `/signup`. <http://localhost:3000/status> shows whether the API and the database answer.

The sample companies are protected locally too. To try settings, projects or uploads, register a company of your own.

## Environment Variables

**API: `server/.env`**

```dotenv
# Required
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DBNAME?sslmode=verify-full"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DBNAME?sslmode=verify-full"
CORS_ORIGINS=http://localhost:3000

# For the sample companies
DATABASE_BRANCH=dev
SEED_USER_PASSWORD=choose-at-least-12-characters

# Optional: attachments. Without these, uploads answer 503 and everything else works.
# STORAGE_BUCKET=attachments
# AWS_ENDPOINT_URL_S3=https://your-storage-endpoint
# AWS_REGION=your-region
# AWS_ACCESS_KEY_ID=your-key-id
# AWS_SECRET_ACCESS_KEY=your-secret-key

# Optional: "off" closes the registration of new companies
COMPANY_SIGN_UP=on
```

`DATABASE_URL` is the pooled connection that the running API uses. `DIRECT_URL` is the direct one for migrations. With another PostgreSQL server, both can be the same.

**Web app: `client/.env.local`**

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
```

These values are samples. Never commit the real files. All variables are explained in [`server/.env.example`](server/.env.example) and the [setup guide](docs/DEPLOYMENT.md#environment-variables).

## NPM Scripts

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the web app, the API and the shared package in watch mode |
| `npm run dev:api`, `npm run dev:web` | Start only one application |
| `npm run build` | Build everything |
| `npm run check` | Type check, lint, test and build. Run it before you push. |
| `npm run typecheck`, `npm run lint`, `npm run test` | Run one of these checks |
| `npm run test:db` | Test the API against a real development database |
| `npm run db:deploy` | Apply the existing migrations |
| `npm run db:seed` | Add the sample companies that are missing. Safe to run again. |
| `npm run db:migrate` | Create a migration after changing `schema.prisma` |
| `npm run db:studio` | Browse the database |
| `npm run db:use-branch` | Point the API at the Neon branch that is checked out |
| `npm run org:create` | Create a company and its administrator from the command line |
| `npm run reminders:send`, `npm run trash:clean` | Run one of the daily jobs by hand |

## Testing

```bash
npm run test       # unit tests, no database needed
npm run test:db    # API tests against a real PostgreSQL database
```

| Suite | Tests | Covers |
| --- | --- | --- |
| Unit tests, API | 252 | Validation, task rules, permissions, dates, exports, and the protection of every route |
| Unit tests, web app | 37 | Dates, board moves, mentions, live updates, safe redirects |
| Database tests | 399 | Roles, separation of companies, transactions, simultaneous requests, constraints, trash |

- **Every protected route** is called without a session, and every change from another website. Both must be refused.
- **Every route that names a record** is called by an administrator of another company, and must answer as if the record did not exist.

The database tests use the database in `server/.env`, take about 25 minutes, and remove the companies they create. They refuse to run when `DATABASE_BRANCH` is `production`.

## Deployment

The web app and the API run as **one Vercel project** with one address, described in `vercel.json`. The database and the files are on Neon.

1. **Prepare the production database.** Set `DATABASE_URL` and `DIRECT_URL` of production in your shell, and run `npm run db:deploy` and `npm run org:create`. The second command creates your company and shows the administrator's password once.
2. **Import the repository in Vercel.** Leave **Root Directory** empty, and do not set a build command.
3. **Add the variables** for the Production environment:

   ```dotenv
   DATABASE_URL="pooled address of the production database"
   CRON_SECRET=at-least-16-random-characters
   STORAGE_BUCKET=attachments
   AWS_ENDPOINT_URL_S3=https://your-storage-endpoint
   AWS_REGION=your-region
   AWS_ACCESS_KEY_ID=your-key-id
   AWS_SECRET_ACCESS_KEY=your-secret-key
   ```

   Leave out `NODE_ENV`, `CORS_ORIGINS`, `WEB_ORIGIN` and `NEXT_PUBLIC_API_URL`. The application takes its address from Vercel.
4. **Deploy**, and open `/api/v1/health/ready`. It answers 200 when the database is connected.

For later releases, run `npm run db:deploy` against production **before** you push code that needs new migrations. The [setup guide](docs/DEPLOYMENT.md) has every step in detail, other hosts, and help with common problems.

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
