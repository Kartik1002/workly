# Workly: working agreement

Project and team management SaaS for software companies. It is also a portfolio project: the owner
must be able to explain every decision in a technical interview. Act as architect, engineer and mentor.

## Product scope

Client projects, milestones and deadlines; tasks, subtasks, priorities and assignments; team workload
and progress; attachments, comments and activity history; notifications; deleted-task recovery.
Users are administrators, managers, developers and testers. There are two dashboards:
Admin/Manager and Employee.

## Stack

- Frontend: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Recharts,
  React Hook Form, Zod, TanStack Query. Deployed on Vercel.
- Backend: Node.js, Express, TypeScript, REST, Zod. Deployed on a Node.js host (not chosen yet).
- Database: Neon PostgreSQL, Prisma ORM, Prisma migrations.

## Architecture rules

- Frontend and backend are separate applications. All business logic lives in Express and is never
  duplicated in Next.js components.
- Strict TypeScript; avoid `any`. Modular structure and reusable components.
- Validate every API input with Zod. Handle errors centrally.
- Enforce role-based access control on the server.
- Paginate, filter and sort on the server.
- Use database transactions wherever an operation must be atomic.
- Write activity logs for important operations.
- Configure through environment variables. Never expose secrets to the frontend or commit them.
- Every data view has loading, empty, success and error states.

## Repository map

- `apps/web`: Next.js. Components call `src/hooks`, hooks call `src/services`. Services use the mock store in
  `src/mocks` until the matching API exists; then only the service bodies change. Read `apps/web/AGENTS.md`.
- `apps/api`: Express. Route, then controller, then service, then `src/database`.
- `packages/shared`: compiled to `dist`; root scripts build it first.
- Database: read `docs/engineering-journal/DATABASE-DESIGN.md` before changing the schema or writing queries.
  Check constraints are only in the migration SQL. Live queries filter `deletedAt: null`.
- Work on the Neon `dev` branch, never `production`. After `neon checkout <branch>`, run `npm run db:use-branch`
  to update `apps/api/.env`. `npm run test:db` tests constraints and needs the database.
- Run `npm run check` from the root before calling work finished.
- Prisma, TypeScript and Node versions are held back on purpose. See TD-005 before upgrading.

## Workflow for each phase

1. Understand the requirement, inspect existing code, identify affected modules.
2. Explain the plan, the concepts behind it, alternatives and edge cases before complicated work.
3. Implement incrementally.
4. Run type checks, linting and relevant tests; fix failures and regressions.
5. Update the journal and interview notes.
6. Suggest a commit boundary and message.

Never mark a phase complete while important functionality is missing. Test important business logic.
Avoid unnecessary dependencies, and do not overcomplicate simple features. Do not start a phase
until the owner asks for it.

## Journal rules (`docs/engineering-journal/`)

- After each meaningful task, update the relevant decision, problem, debugging, architecture, phase
  and interview files, with real file paths.
- Record only what happened. Never invent decisions, problems, root causes or benchmark numbers.
- Mark an unproven root cause as "Investigation in progress".
- Never describe an unimplemented feature as existing.
- Skip typos and routine compiler warnings.
- When asked why something was done, answer from the code and the journal.
