<img src="assets/brand/workly-logo.svg" alt="Workly" height="48">

Project and team management for software companies.

**Status:** the foundation and an interactive UI prototype are in place. The UI runs on sample data held
in the browser. The API has health endpoints only. There is no authentication or data model yet.

## Structure

```text
apps/web          Next.js frontend
apps/api          Express API, the only application that connects to the database
packages/shared   Types, constants and Zod schemas used by both
docs/engineering-journal   Decisions, problems, architecture and interview notes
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

3. In the Neon console, open **Connect** and copy two connection strings into `apps/api/.env`:
   - `DATABASE_URL`: the **pooled** string (its host contains `-pooler`). Set `sslmode=verify-full`.
   - `DIRECT_URL`: the **direct** string, with connection pooling turned off.

   With access to the project, the [Neon CLI](https://neon.com/docs/cli/install.md) can fetch them:
   `neon link --org-id org-empty-pond-07591054 --project-id damp-resonance-05814621` writes a root
   `.env.local`. The API does not read that file, so copy `DATABASE_URL` to `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED` to `DIRECT_URL` in `apps/api/.env`. Do this again after `neon checkout`.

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

To see the other dashboard, open the account menu at the top right and choose **Preview as employee**.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run everything in watch mode |
| `npm run dev:api` / `npm run dev:web` | Run one application |
| `npm run check` | Type check, lint, test and build everything |
| `npm run db:migrate` | Create and apply a migration in development |
| `npm run db:deploy` | Apply existing migrations in production |
| `npm run db:studio` | Browse the database |

## Troubleshooting

- **The API stops with "Invalid environment configuration":** the message names each missing or invalid
  variable. Compare `apps/api/.env` with `.env.example`.
- **The database shows as unavailable:** check `DATABASE_URL`. The API log contains the underlying error.
- **`EBADENGINE` warnings during install:** two packages used by ESLint ask for Node.js 22.18. They work on
  22.16. Upgrading Node.js removes the warnings.
