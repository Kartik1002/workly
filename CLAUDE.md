# Workly: working agreement

Project and team management SaaS for software companies. It is also a portfolio project: the owner
must be able to explain every decision in a technical interview. Act as architect, engineer and mentor.

## Product scope

Client projects, milestones and deadlines; tasks, subtasks, priorities and assignments; team workload
and progress; attachments, comments and activity history; notifications; deleted-task recovery.
Many companies share one installation and must never see each other's data. Roles: Administrator, Project
Manager, Team Lead, Developer, Tester, Viewer. There are two dashboards: reports (needs `report:view`) and
personal.

## Stack

- Frontend: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Recharts,
  React Hook Form, Zod, TanStack Query. Deployed on Vercel.
- Backend: Node.js, Express, TypeScript, REST, Zod. Deployed on Vercel, in the same project as the web app (`vercel.json`).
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

- `client`: Next.js. Components call `src/hooks`, hooks call `src/services`. Services call the API;
  there is no sample data in the browser. Read `client/AGENTS.md`.
  Show task buttons and moves from `task.access`, which the API sends; do not repeat its rules in the frontend.
- `server`: Express. Route, then controller, then service, then `src/database`.
- `packages/shared`: compiled to `dist`; root scripts build it first.
- Database: read `docs/DATABASE-DESIGN.md` before changing the schema or writing queries.
  Check constraints are only in the migration SQL. Live queries filter `deletedAt: null`.
- Access control: check permissions, never role names. Routes use `requirePermission`; services call
  `authorizeProject` or `authorizeTask` from `services/authorization.service.ts`, passing their transaction.
  Change anything inside a project through `changeProject` in `services/project-change.service.ts`, and anything inside a task
  through `changeTask` in `services/tasks.service.ts`.
  List queries and counts start from `reachableProjects(actor)`. People are deactivated, never deleted. The company comes from the session, never from input.
- "Blocked by" links are changed only in `services/task-dependencies.service.ts`, which refuses loops. A task with open blockers cannot be completed.
- Activity is added only with `recordActivity`, in the transaction of the change. `utils/activity-text.ts` writes the sentences.
- Open pages ask `GET /changes` every 10 seconds (`client/src/hooks/use-live-updates.ts`) and load their lists again when it differs. It works through
  `projects.revision`, which `lockProject` raises in every project change.
- Notifications are added only with `addNotifications`, in the transaction of the change. Reminders need a `dedupeKey` (TD-033).
- Dashboards count in the database, inside the projects from `findScope` (`services/dashboard.service.ts`). Never load records to count them.
- "Today" is the day in the company's time zone: `todayIn(actor.timeZone)` in the API, `today()` from `lib/dates.ts` in the web app. Never use the server's or browser's own day.
- Trash: only `services/trash.service.ts` deletes tasks for good. Files are removed only through `services/file-deletions.service.ts` (TD-036).
- Attachments: only `services/storage.service.ts` talks to the bucket. Never return a `storageKey`, and never make the bucket public.
- Sign-in: email and password only. Every way in ends in `startSession` (`utils/sign-in.ts`). New people join only through an invitation or "Add employee"; a new company starts in `services/sign-up.service.ts`.
- Demo companies (`organizations.isDemo`) have public passwords. `middlewares/protect-demo.ts` lists the few changes that are allowed there; a new route is closed until it is
  added to that list and to `tests/protect-demo.test.ts`. Visitors may delete two tasks and two comments a day per company (`demo-limits.service.ts`).
- No email is sent without `SMTP_HOST`. Every flow must also work without it, and the README describes the application without email.
- `tests/routes.test.ts` and `tests/database/isolation.db-test.ts` call every route. For a new nested router or path parameter, extend `tests/list-routes.ts` or the example IDs.
- Colours: use the tokens in `client/src/app/globals.css`, so both themes work. Add new tokens to `:root` and `.dark`.
- Every source file starts with a comment that says what it is for. Keep it true. Never edit an applied migration, not even its comments.
- Deployment: one Vercel project with two services (`vercel.json`). The API starts in `server/src/vercel.ts` there and in `server/src/server.ts` elsewhere. Work that
  outlives a request does not survive on Vercel: await it, or make it a job in `routes/jobs.routes.ts` and add it to `schedules`.
- The folders are `server` and `client`; their packages are still `@workly/api` and `@workly/web`.
- After changing `PERMISSIONS`, run `syncPermissions` (the seed and `org:create` do).
- Work on the Neon `dev` branch, never `production`. After `neon checkout <branch>`, run `npm run db:use-branch`
  to update `server/.env`. `npm run test:db` tests constraints and needs the database.
- Run `npm run check` from the root before calling work finished.
- Prisma, TypeScript and Node versions are held back on purpose. See TD-005 before upgrading.

## Workflow for each phase

1. Understand the requirement, inspect existing code, identify affected modules.
2. Explain the plan, the concepts behind it, alternatives and edge cases before complicated work.
3. Implement incrementally.
4. Run type checks, linting and relevant tests; fix failures and regressions.
5. Update the journal and interview notes.
6. Commit each completed, verified feature. See "Git Commit Guidelines".

Never mark a phase complete while important functionality is missing. Test important business logic.
Avoid unnecessary dependencies, and do not overcomplicate simple features. Do not start a phase
until the owner asks for it.

## Journal rules (`docs/engineering-journal/`)

- Public, in Git: `ARCHITECTURE`, `API-DESIGN`, `DATABASE-DESIGN`, `DEPLOYMENT` and `PERFORMANCE` in `docs/`, and `docs/screenshots/`. Keep them current, and commit them with
  the change they describe. They must not link to private files or use their IDs (`TD-xxx`).
- Everything else in `docs/` is private and stays on the owner's computer. `.gitignore` lists what is public: never add a private file, and never force-add one.
- After each meaningful task, update the relevant decision, problem, debugging, architecture, phase
  and interview files, with real file paths.
- Record only what happened. Never invent decisions, problems, root causes or benchmark numbers.
- Mark an unproven root cause as "Investigation in progress".
- Never describe an unimplemented feature as existing.
- Skip typos and routine compiler warnings.
- When asked why something was done, answer from the code and the journal.

## Git Commit Guidelines

Follow these Git practices throughout the project:

1. **Commit after every completed feature:** Once a feature is implemented, tested, and working, create a Git commit before moving to the next feature.
2. **Meaningful commit messages:** Write commit messages like an experienced human developer. Keep them short, clear, descriptive, and focused on what changed and why.
3. **Use Conventional Commits:** Follow this format:
   - `feat:` for new features
   - `fix:` for bug fixes
   - `refactor:` for code improvements
   - `docs:` for documentation
   - `test:` for tests
   - `chore:` for configuration and maintenance
   - `perf:` for performance improvements

4. **Examples of good commit messages:**
   - `feat(projects): add project creation with input validation`
   - `fix(auth): prevent expired sessions from accessing protected routes`
   - `refactor(api): separate business logic from route handlers`
   - `test(tasks): cover task status transition rules`
   - `docs(database): explain indexing and relationship constraints`

5. **Avoid poor commit messages:**
   - `update code`
   - `changes`
   - `fixed bugs`
   - `Claude commit`
   - `implemented everything`

6. **Commit authorship:**
   - My Git identity is already configured. Never change my Git username or email.
   - Do not add `Co-Authored-By: Claude` or any Claude attribution to commit messages.
   - Do not modify Git author configuration.
   - My commits must be attributed to my configured Git identity.

7. **Before every commit:**
   - Review `git status`.
   - Review the actual changes using `git diff`.
   - Run relevant tests, linting, and type checks.
   - Stage only files related to the completed feature.
   - Never commit `.env`, secrets, credentials, or generated files unnecessarily.

8. **Commit discipline:**
   - Make separate commits for logically independent features.
   - Never combine unrelated features into one commit.
   - Do not make empty commits.
   - Never amend, rebase, reset, or rewrite existing commits unless I explicitly request it.
   - Never force-push without my explicit permission.

9. **After committing:**
   - Show me the commit hash and commit message.
   - Briefly explain what was included in the commit.
   - Continue to the next feature only after the current feature is committed.

**Most important:** Treat Git commits as part of the development workflow, not as an optional final step. Every completed and verified feature should have its own meaningful, human-written commit.
