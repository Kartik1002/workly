# API Design

Base path: `/api/v1`. The version is in the path so that a breaking change can run beside the old one.

## Responses

Success wraps the payload in `data`, which leaves room for pagination details later:

```json
{ "data": { "status": "ok", "database": "connected" } }
```

Errors always have this shape (`packages/shared/src/schemas/api-error.ts`):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid data.",
    "details": [{ "path": "page", "message": "Too small" }],
    "requestId": "5fc9…"
  }
}
```

Clients act on `code`, never on `message`. `requestId` matches the `X-Request-Id` header and the API log.

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Input fails its Zod schema (`validators/parse-input.ts`) |
| 400 to 499 | `BAD_REQUEST` | Express cannot read the request, for example malformed JSON or a body that is too large |
| 401 | `UNAUTHENTICATED` | No valid session. The frontend sends the person to sign in. |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | The record is visible, but this action is not allowed |
| 404 | `NOT_FOUND` | No such route or record, or a record the person may not know about |
| 409 | `CONFLICT` | Name, key or email already used; skill in use; last administrator; archived project; removing the project's manager; status Assigned without an assignee |
| 429 | `TOO_MANY_REQUESTS` | Too many failed sign-ins or password changes, too many uploads, or repeated wrong invitation tokens |
| 500 | `INTERNAL_ERROR` | Anything unexpected. Details go to the log only. |
| 503 | `DATABASE_UNAVAILABLE` | The database cannot be reached |
| 503 | `STORAGE_UNAVAILABLE` | File storage is not configured or did not answer |

## Endpoints

| Endpoint | Purpose | Access |
| --- | --- | --- |
| `GET /health` | The process is running. Does not touch the database. | Public |
| `GET /health/ready` | Runs `SELECT 1`. 200 when connected, otherwise 503. | Public |
| `POST /auth/login` | Sets the session cookie | Public, rate limited |
| `POST /auth/logout` | Ends this session | Public |
| `GET /auth/me` | Person, company, role and permissions | Signed in |
| `PATCH /auth/me` | Change the person's own settings | Signed in |
| `POST /auth/change-password` | Needs the current password; signs out other devices | Signed in, rate limited |
| `GET /auth/options` | Whether this installation sends email and accepts new companies | Public |
| `POST /auth/password-reset/request`, `/complete` | Send a link; set a new password with its token | Public, rate limited |
| `POST /auth/sign-up` | Create a company and its administrator in one step. 403 when a mail server is set up. | Public, rate limited |
| `POST /auth/sign-up/request`, `/preview`, `/complete` | Send a link; read the address behind it; create the company and its administrator | Public, rate limited |
| `POST /auth/invitation/preview`, `/accept` | Read an invitation; join with a password. The token is in the body, so it stays out of logs. | The token, rate limited |
| `GET`, `POST /invitations`, `DELETE /invitations/:id` | Open invitations; invite (the answer has the link, once); revoke | `user:manage`, and no role above one's own |
| `GET /users` | List employees, see below | `user:read` |
| `POST /users`, `PATCH /users/:id` | Add; edit, change role, deactivate or reactivate (`isActive`), replace password | `user:manage` |
| `GET /users/:id` | Details | `user:read`, or own record |
| `GET /users/:id/work` | Workload, and tasks grouped by status | `user:read`, or own record |
| `GET /users/:id/allocations` | Projects of one person | `user:read`, or own record |
| `GET /users/:id/avatar` | The picture itself, not JSON | `user:read`, or own record |
| `PUT`, `DELETE /users/:id/avatar` | Send raw JPEG, PNG or WebP bytes, at most 256 KB; remove | `user:manage`, or own record |
| `GET /allocations` | Everyone in the projects the viewer can reach. `search`, `page`, `pageSize` | `user:read` |
| `GET /skills`; `POST /skills`, `PATCH`, `DELETE /skills/:id` | List with number of people; change | `user:read`; `user:manage` |
| `GET /departments`; `POST /departments` | List; add | `user:read`; `user:manage` |
| `GET /roles` | Roles and their permissions | `role:manage` or `user:manage` |
| `PUT /roles/:id/permissions` | Change what a role may do | `role:manage` |
| `GET /projects` | List, see below | Signed in; only reachable projects |
| `POST /projects` | Create, with first members | `project:create` |
| `GET /projects/:id` | Details, original date and progress | Can reach the project |
| `PATCH /projects/:id` | Edit, change status or dates, archive or restore (`isArchived`) | `project:update` |
| `GET /projects/:id/deadlines` | Next dates of the project, milestones and tasks | Can reach the project |
| `GET /projects/:id/deadline-changes`, `/activity` | Date history; feed. Both in pages. | Can reach the project |
| `GET /projects/:id/members` | Team and responsibilities. Skills, allocation and workload only with `user:read`. | Can reach the project |
| `POST .../members`, `PATCH`, `DELETE .../members/:userId` | Add, change role or allocation, remove | `project:manage_members` |
| `GET .../milestones`, `GET .../features` | With progress | Can reach the project |
| `POST`, `PATCH`, `DELETE` on both | `taskIds` on a feature replaces its list of tasks | `milestone:manage` |
| `GET /projects/:id/access` | What the person may do in this project | Can reach the project |
| `GET /tasks` | List, see below | Signed in; only reachable projects |
| `GET /tasks/board` | One column per status with its count and first cards. Same filters, without `status`; `limit` per column. | Signed in; only reachable projects |
| `POST /tasks` | Create. With only `bug:report`: type `BUG`, no dates, estimate, status or people. | `task:create` or `bug:report`; people need `task:assign` |
| `GET /tasks/:id`, `/activity` | All fields with subtasks; feed in pages | Can reach the task |
| `PATCH /tasks/:id` | Any fields; each is checked on its own | Per field |
| `DELETE /tasks/:id` | Move to the trash | `task:delete` |
| `GET /tasks/trash`, `POST /tasks/:id/restore` | Deleted tasks in pages, with `expiresAt` and `daysLeft`; bring one back | `task:delete` |
| `POST /tasks/:id/purge` | Delete for good a task that is in the trash. Needs `{ "confirmation": "DELETE" }`. | `task:purge` |
| `GET`, `PUT /settings/trash` | How long deleted tasks are kept: 15 or 30 days | `organization:manage` |
| `PUT /settings/company` | Name and time zone. Everyone gets both with `GET /auth/me`. | `organization:manage` |
| `POST /tasks/:id/blockers`, `DELETE .../blockers/:blockerId` | Add or remove a task that must be finished first. Loops are refused. | May edit the task |
| `GET`, `POST /tasks/:id/time`, `DELETE .../time/:timeEntryId` | Time logged on the task; log; remove | Can reach the task; `LOG_TIME` in the task's allowed actions |
| `GET /reports/time`, `/reports/time/tasks` | Sums by person and project; by task, in pages | Signed in; only own time without `report:view` |
| `GET /tasks/export`, `/projects/export`, `/users/export`, `/reports/time/export` | CSV with the filters of the list, at most 5,000 rows | As the list; rate limited |
| `POST /tasks/:id/subtasks`, `PATCH`, `DELETE .../subtasks/:subtaskId` | Answer with the whole task | `task:manage`, or own task. A subtask's owner may set its status. |
| `GET /tasks/:id/comments` | Newest first, in pages. Each says whether this person may edit or delete it. | Can reach the task |
| `POST .../comments`, `PATCH .../comments/:commentId` | `body` and `mentionIds` | `comment:create`; only the author edits |
| `DELETE .../comments/:commentId` | Removes the text for good | Author, or `comment:moderate` |
| `GET /tasks/:id/attachments` | All files of the task, at most 50 | Can reach the task |
| `POST .../attachments?fileName=` | The file as the body, sent as `application/octet-stream`, at most 4 MB | `attachment:create` on own or reviewed tasks, or `task:manage`; rate limited |
| `GET .../attachments/:attachmentId/link` | An address that downloads the file for 60 seconds | Can reach the task |
| `DELETE .../attachments/:attachmentId` | Removes the row and the file | Uploader, or `task:manage` |
| `GET /tasks/:id/access` | Allowed actions and next statuses | Can reach the task |
| `GET /changes` | Two texts that differ when something in the person's projects or notifications changed | Signed in |
| `GET /notifications` | The person's own, newest first, in pages. `filter` is `all`, `unread` or `read`. | Signed in |
| `GET /notifications/unread-count` | `{ count }` | Signed in |
| `PATCH /notifications/:id` | `{ isRead }` marks one as read or unread | Its recipient |
| `POST /notifications/read-all` | Marks all of the person's own as read | Signed in |
| `GET /jobs/reminders`, `/jobs/trash` | Daily jobs, started by the scheduler | The `CRON_SECRET` |
| `GET /dashboard/reports` | Numbers, charts, recent tasks, deadlines, projects and team | `report:view` |
| `GET /dashboard/me` | The person's own numbers, tasks and activity | Signed in |

Every route outside `/health`, `/auth` and `/jobs` needs a session, because `routes/index.ts` applies `authenticate` before
declaring them.

`GET /users` accepts `search` (name or email), `departmentId`, `role` (key), `skillIds` (comma-separated; people must have
all of them), `status` (`ACTIVE` or `DEACTIVATED`), `sortBy` (`name` or `joinedAt`), `sortDirection`, `page` and `pageSize`
(at most 100). Lists answer with `items`, `total`, `page` and `pageSize`.

`GET /projects` accepts `search` (name, client or key), `status`, `priority`, `archived` (`false` unless given), `sortBy` (`name`,
`status`, `priority`, `startDate` or `endDate`), `sortDirection`, `page` and `pageSize`.

`GET /tasks` accepts `search` (title, or a key such as `ATL-12`), `status`, `priority`, `type`, `projectId`, `assigneeId` (or `none`), `mine`,
`dueFrom`, `dueTo`, `sortBy` (`title`, `project`, `priority`, `status`, `dueDate` or `createdAt`), `sortDirection`, `page` and `pageSize`.
Tasks of archived projects appear only when `projectId` names the project.

`GET /dashboard/reports` accepts `projectId`, `from` and `to` (days on which tasks were created, both included). `isCompanyWide` in the answer says whether the
numbers cover the company or only the person's projects. `team` is null without `user:read`. `GET /dashboard/me` accepts `projectId`.

Activity feeds answer with `action`, `message` (a sentence without the person's name), `change` (`from` and `to`, or null), `actor`, `task` and `createdAt`.
No endpoint creates an event.

Changing a project's delivery or forecast date, or a milestone's due date, needs a `reason` in the same request. For a task's due date it is optional.

In the shared demo companies, most changes answer 403, whatever the person's role allows.

There is no `DELETE /users/:id` and no endpoint that deletes a project.

Requests are limited to 20,000 in 15 minutes per address, except the health endpoints. Sign-in, invitations, password changes and uploads have lower limits of their own.

The two health endpoints are separate because they answer different questions. If a host restarted the API whenever the database
was down, restarts would not fix anything.
