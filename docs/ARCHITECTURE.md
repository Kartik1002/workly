# Architecture

## System

```mermaid
flowchart LR
  U[Browser] --> F["Next.js frontend<br/>client"]
  U -->|"REST / JSON with session cookie"| B["Express API<br/>server"]
  B -->|"Prisma, pooled connection"| D[("Neon PostgreSQL")]
  B -->|"S3 API"| O[("Private file storage")]
  U -->|"signed address, 60 s"| O
  S["packages/shared<br/>types, codes, Zod schemas"] -.-> F
  S -.-> B
```

The two applications are separate programs. All business rules are in the API. In production both run in one Vercel project under one address, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Frontend

```mermaid
flowchart LR
  R["app/ routes"] --> F["features/ screens"] --> H["hooks/ TanStack Query"] --> S["services/"]
  S --> A["services/api-client.ts to the API"]
```

| Folder in `client/src` | Responsibility |
| --- | --- |
| `app` | Routes and metadata. `(app)` pages share the sidebar layout. |
| `features` | Screens grouped by domain |
| `components/ui` | shadcn/ui primitives |
| `components/shared`, `components/layout` | Reusable product components; application shell |
| `hooks` | All reads and writes of server state |
| `services` | One function per API call |
| `types` | Data shapes of the API's answers |
| `lib` | Dates, labels and colors, small helpers |

## Signing in

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant D as PostgreSQL
  B->>A: POST /auth/login (email, password)
  A->>D: Find user, verify Argon2id hash
  A->>D: Store SHA-256 of a new random token
  A-->>B: Set-Cookie (HttpOnly token)
  B->>A: GET /auth/me with cookie
  A->>D: Find session, user, role and permissions
  A-->>B: Person, company, permissions
```

`client/src/providers/session-provider.tsx` calls `/auth/me` before showing any page in `app/(app)` and sends
signed-out visitors to `/login`. This check runs in the browser. Pages contain no private data until the API has answered.

## Attachments

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express API
  participant S as File storage
  participant D as PostgreSQL
  B->>A: POST file
  A->>D: May this person attach to this task?
  A->>A: Check size, name and contents
  A->>S: Store under a random key
  A->>D: Row and activity in one transaction
  B->>A: GET link
  A->>D: Can this person reach the task?
  A-->>B: Signed address, valid for 60 seconds
  B->>S: Download
```

## Backend

A request passes through these steps, in this order (`server/src/app.ts`):

1. `middlewares/request-logger.ts` assigns a request ID and logs the request.
2. Helmet sets security headers, CORS checks the origin, and the JSON parser limits the body to 100 KB.
3. `middlewares/verify-origin.ts` refuses changes sent by other websites. `authenticate.ts` finds the session and
   sets `req.actor`; `requirePermission` refuses early.
4. `routes` choose a controller, which reads the request and calls a service.
5. `services` hold the business rules, call `services/authorization.service.ts` for the specific record, and use
   `database/prisma.ts`.
   Every change inside a project runs through `changeProject` in `services/project-change.service.ts`: one
   transaction that locks the project, checks permission and refuses archived projects. Tasks and subtasks use
   `changeTask`, which is built on it.
6. Any error goes to `middlewares/error-handler.ts`, the only place that builds error responses.

`app.ts` builds the application and `server.ts` opens the port, so tests can run without one. On shutdown
the server finishes current requests and running jobs, then closes the database pool.

## Other areas

| Area | How it works |
| --- | --- |
| Database | See [DATABASE-DESIGN.md](DATABASE-DESIGN.md) |
| Authentication | Server-side sessions. The cookie holds a random token, and the database only its hash. |
| Authorization | Checked in the API. The web app hides pages and buttons by permission, which is not a security control. |
| File uploads | Profile pictures are stored in PostgreSQL, task attachments in a private S3-compatible bucket |
| Notifications | Saved in the same transaction as the change that causes them. Email is switched off without a mail server, and the live demo has none. |
| Live updates | Visible pages ask every 10 seconds whether anything is new |
| Background jobs | Deadline reminders and emptying the trash. Vercel's scheduler calls `/api/v1/jobs/...` once a day; on a host that runs all the time, the API does it every hour. |
| Dashboards | Two endpoints that count in the database |
| Shared demo | `middlewares/protect-demo.ts` lists the few changes that visitors may make in a demo company. Everything else is refused. |
