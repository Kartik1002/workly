# Database Design

| What | Where |
| --- | --- |
| Schema | `server/prisma/schema.prisma` |
| Migrations | `server/prisma/migrations` |
| Seed | `server/prisma/seed.ts` and `seed-data*.ts`: three sample companies |
| Tests | `server/tests/database/constraints.db-test.ts`, run with `npm run test:db` |

## Entity-relationship diagram

Columns are left out. "Audit" links from records to the users who created, updated or deleted them are also
left out, because nearly every table has them.

```mermaid
erDiagram
  Organization ||--o{ User : ""
  Organization ||--o{ Role : ""
  Organization ||--o{ Department : ""
  Organization ||--o{ Skill : ""
  Organization ||--o{ Project : ""
  User ||--o{ Session : ""
  Organization ||--o{ Invitation : ""
  Role ||--o{ Invitation : "will have"
  Department |o--o{ Invitation : ""
  User ||--o| UserAvatar : ""
  Role ||--o{ User : "has"
  Role ||--o{ RolePermission : ""
  Permission ||--o{ RolePermission : ""
  Department |o--o{ User : "groups"
  User ||--o{ UserSkill : ""
  Skill ||--o{ UserSkill : ""
  User ||--o{ Project : "is accountable for"
  User ||--o{ ProjectMember : ""
  Project ||--o{ ProjectMember : ""
  Project ||--o{ Milestone : ""
  ProjectMember |o--o{ Milestone : "owns"
  Project ||--o{ Feature : ""
  Milestone |o--o{ Feature : "groups"
  Project ||--o{ Task : ""
  Milestone |o--o{ Task : "directly"
  Feature |o--o{ Task : ""
  ProjectMember |o--o{ Task : "primary assignee"
  ProjectMember |o--o{ Task : "reviews"
  ProjectMember ||--o{ TaskCollaborator : ""
  ProjectMember |o--o{ Subtask : "owns"
  Task ||--o{ TaskCollaborator : ""
  Task ||--o{ Subtask : ""
  Task ||--o{ Comment : ""
  Comment ||--o{ CommentMention : ""
  User ||--o{ CommentMention : "is mentioned"
  Task ||--o{ Attachment : ""
  Task ||--o{ TaskStatusHistory : ""
  Task |o--o{ DeadlineChangeHistory : "one of three"
  Milestone |o--o{ DeadlineChangeHistory : "one of three"
  Project |o--o{ DeadlineChangeHistory : "one of three"
  Project ||--o{ Activity : ""
  Task |o--o{ Activity : ""
  User ||--o{ Notification : "receives"
  Project ||--o{ Notification : ""
  Task |o--o{ Notification : ""
```

## Entities

| Entity | Purpose |
| --- | --- |
| Organization | A customer company, with how long it keeps deleted tasks (15 or 30 days) and whether it is a shared demo (`is_demo`). Everything else belongs to one, directly or through a project or user. |
| User | A person in one company. Deactivated, never deleted. |
| UserAvatar | Profile picture, apart from the user so that lists never load image bytes |
| Session | A signed-in browser. Deleting the row signs it out. |
| Invitation | An open invitation with the future name, email, role and department. Stores only a hash of the link's token. |
| Role, Permission, RolePermission | Organisation-wide role and what it allows. Each company has its own roles; the permission list is shared and defined in `packages/shared`. |
| Department | One optional department per person |
| Skill, UserSkill | Shared skill list and who has each skill |
| Project | Client work with a key (`ATL`), dates and one manager |
| ProjectMember | Who works on a project. `role` is a label (developer, tester, designer, contributor) and grants nothing. `allocationPercent` is the planned share of working time, empty when not configured. |
| Milestone | A dated checkpoint with an optional owner. `completedOn` is set exactly when it is completed. |
| Feature | A **deliverable**: something the client receives, built through tasks |
| Task | The unit of work, with a type, a number that is unique inside its project, one assignee, one reviewer and an estimate in minutes |
| TaskCollaborator | People helping the primary assignee |
| Subtask | A step of a task, with its own status and optional owner |
| Comment | Text on a task. `updatedAt` is later than `createdAt` only when the text was edited. |
| CommentMention | Who an "@Name" in a comment is |
| Attachment | Describes a file. The file itself is in object storage under `storageKey`. |
| Activity | The feed for a task or project: action, new value (`detail`) and old value (`previous`). The API writes the sentence. |
| Notification | A message for one recipient about a project and, usually, a task. `readAt` empty means unread. `dedupeKey` names a reminder. |
| FileDeletion | A file that must still be removed from storage. The row goes when the file is gone. |
| TaskStatusHistory | Every status a task has had |
| DeadlineChangeHistory | Every deadline of a task, milestone or project |

## Important relationships

### Companies

`organizationId` is on users, roles, departments, skills and projects. Tasks, comments and history get it
through their project, so it is not repeated there.

Foreign keys between these tables include it. A project cannot have a manager or member from another company, and
a user cannot have another company's role. On `ProjectMember` and `UserSkill` the value is repeated so both
keys can check it.

Not covered by foreign keys: the author columns (`createdById`, `authorId`, `actorId`) and a notification's
recipient. They must come from the session or from the project's members.

### Users and projects

This is many-to-many through `ProjectMember`. Someone who leaves gets a `leftAt` date and their row stays,
because finished tasks still refer to it. Coming back clears the date.

The accountable manager is `Project.managerId`. One required column can hold neither zero nor two people. The
manager also has a member row, so tasks can be assigned to them.

### A task cannot point outside its project

A normal foreign key only proves that a milestone exists, not that it is in the same project. These foreign
keys use two columns, so PostgreSQL checks both facts:

| Link | Foreign key |
| --- | --- |
| Assignee is a member of the project | `(projectId, assigneeId)` to `ProjectMember` |
| Reviewer is a member of the project | `(projectId, reviewerId)` to `ProjectMember` |
| Subtask owner is a member of the project | `(projectId, ownerId)` to `ProjectMember` |
| Subtask row matches its task's project | `(taskId, projectId)` to `Task` |
| Milestone owner is a member of the project | `(projectId, ownerId)` to `ProjectMember` |
| Collaborator is a member of the project | `(projectId, userId)` to `ProjectMember` |
| Collaborator row matches its task's project | `(taskId, projectId)` to `Task` |
| Milestone or feature is in the same project | `(milestoneId, projectId)` and `(featureId, projectId)` |
| Task of an activity or notification is in the same project | `(taskId, projectId)` to `Task` |

`TaskCollaborator.projectId` and `Subtask.projectId` repeat a value from the task. They cannot become wrong, because the foreign key
compares them with the task.

### Milestone or feature

A task belongs to a feature, or straight to a milestone, or to neither. It cannot have both: a feature already
has its milestone, and a second copy on the task could disagree.

### Original and revised deadlines

The current deadline is on the task, milestone or project. History has one row per value, and the first row
(`previousDate` empty) is the original. There is no `originalDueDate` column to keep in step.

A project also has an optional `forecastDate`: when the team expects to deliver, if that differs from the agreed date. Its
changes are in the same table with `kind` `FORECAST`.

One table serves three parents through three optional foreign keys, with a check that exactly one is set. A
generic `entityType` + `entityId` pair would be shorter, but the database could not verify it.

### Activity and status history

A status change is written to both. `Activity` is text for people. `TaskStatusHistory` has typed from and to
values for calculations such as time spent in review. They must be written in the same transaction.

### Other tables and columns

| Table or column | Purpose |
| --- | --- |
| `password_resets` | One row per person with the hash of the link's token |
| `company_sign_ups` | Addresses that asked to register, for 24 hours |
| `organizations.time_zone` | The company's day |
| `task_dependencies` | Which task waits for which. Both must be in the same project. |
| `time_entries` | Logged time |
| `projects.revision` | Raised by every change in the project, for live updates. `updated_at` stays untouched. |

Whether a notification's email was sent is stored on the notification itself.

## Deleting

| Record | Behaviour |
| --- | --- |
| User | Restrict. Set `deactivatedAt`, so past work keeps its author. |
| Role, Department | Restrict while someone uses it |
| Skill | Restrict while someone has it |
| Permission | Cascade to its link rows only |
| UserAvatar | Real delete |
| Organization | Restrict while it has any data |
| Session | Real delete; also removed with its user |
| Invitation | Real delete when it is accepted or revoked. An expired one stays in the list until it is revoked or replaced. |
| Project | Archive with `archivedAt` and `archivedById`. Soft delete columns exist, but no endpoint uses them. A real delete is restricted. |
| ProjectMember | Restrict while tasks refer to it. Set `leftAt`. |
| Milestone, Feature | Real delete, restricted while tasks or features are linked. Unlink them first, including tasks in the trash. |
| Comment, Attachment | Real delete. The mentions go with the comment. The file is removed from storage after the row. |
| Task | Soft delete, so it can be restored. Purging is a real delete that cascades to its content, history, activity and notifications. |

Restrict is the default choice. Cascade is used only where the child has no meaning without its parent. Set
null is not used: with two-column foreign keys it would also try to empty the required `projectId`.

A purge also adds a `PURGED` activity to the project, and puts the files in `file_deletions`, all in one transaction. Only `services/trash.service.ts` purges.

**Every query for live records must filter `deletedAt: null`.** The database does not do it automatically.

## Constraints

Besides foreign keys and unique values, the migrations have 28 check constraints, written by hand because
Prisma's schema language cannot express them.

| Rule | Tables |
| --- | --- |
| End, due or forecast date is not before the start date | projects, tasks, milestones |
| Completion date is set exactly when the status is `COMPLETED` | milestones |
| `archivedAt` and `archivedById` are both set or both empty | projects |
| Only a project has a forecast | deadline_change_history |
| A task has `completedAt` exactly when its status is `COMPLETED` | tasks |
| Milestone or feature, not both | tasks |
| An estimate is more than zero | tasks |
| A task does not block itself | task_dependencies |
| A time entry has 1 to 1,440 minutes | time_entries |
| `deletedAt` and `deletedById` are both set or both empty | projects, tasks |
| Exactly one target; the date really changed | deadline_change_history |
| The status really changed | task_status_history |
| Allocation from 1 to 100 | project_members |
| Picture is JPEG, PNG or WebP, at most 256 KB | user_avatars |
| Key format, positive numbers and sizes, leaving after joining | projects, tasks, subtasks, attachments, project_members |

Emails, skill names and department names use `citext`, so they are unique regardless of letter case. An email is
unique everywhere, because it identifies the person at sign-in. Project keys, role keys, skills and departments
are unique inside a company.

An email has one open invitation per company. A person gets each reminder once (`recipient_id, dedupe_key`). These keys also decide when two requests arrive at the same moment.

### Rules the API must enforce

The database does not check these:

- The manager has an active member row.
- New assignees, reviewers, collaborators, subtask owners and milestone owners are active and have not left the project (`leftAt` is empty).
- A task with the status `ASSIGNED` has an assignee.
- The primary assignee is not also a collaborator.
- Newly mentioned people are active members of the project.
- Every status or deadline change adds its history row.
- Moving a task to another project gives it a new number and new links.

## Transactions

| Operation | Written together |
| --- | --- |
| Create a project | project, manager's member row, other members, first deadline and forecast, activity |
| Change a project | project, date history, new manager's member row, activity |
| Remove a member | `leftAt`, their open tasks and milestones, activity |
| Delete a milestone or feature | unlinked tasks and features, the record, activity |
| Add or edit an employee | user, skills; when adding, their open invitation is removed; when editing also role checks, administrator count, ended sessions |
| Accept an invitation | invitation removed, user |
| Create a task | increment `Project.nextTaskNumber`, task, collaborators, first status, first deadline, activity, notifications |
| Change a task | task, collaborators, status history, deadline history, one activity per kind of change, notifications |
| Change a subtask | subtask, `updatedById` of its task, activity |
| Delete or restore a task | task, activity |
| Add, edit or delete a comment | comment, mentions, activity (not for an edit), notifications of new mentions |
| Add or delete an attachment | row, activity. The file is stored before and removed after the transaction. |

Incrementing `nextTaskNumber` locks the project row until the transaction ends, so two people creating tasks
at the same time cannot get the same number.

## Indexing strategy

PostgreSQL indexes primary keys and unique values, but not foreign keys. An index is added for a query the
screens need, or for a foreign key whose parent is really deleted.

| Index | Serves |
| --- | --- |
| `tasks (project_id, status)` live only | Project board and progress |
| `users (organization_id, name)`, `sessions (user_id)` | Team list; signing out other devices |
| `tasks (assignee_id, status, due_date)` live only | My Tasks, workload |
| `tasks (reviewer_id, status)` live only, `subtasks (project_id, owner_id)` | My Tasks; clearing the work of someone who leaves |
| `tasks (due_date)` live only | Calendar, overdue, reminders |
| `tasks (created_at desc)` live only | Default order of All Tasks |
| `tasks (deleted_at)` deleted only | Trash and purge |
| `tasks (milestone_id)`, `tasks (feature_id)`, `features (milestone_id)` | Work inside a milestone or feature |
| `projects (organization_id, status, end_date)` live only, `projects (manager_id)` | Project list and deadlines |
| `milestones (project_id, due_date)` | Project timeline |
| `project_members (user_id)`, `task_collaborators (user_id)` | A person's projects and shared tasks |
| `activities` by project, task or actor, newest first | The three feeds |
| `notifications (recipient_id, created_at desc)` | Notification page |
| `notifications (recipient_id)` unread only | Unread badge |
| `comment_mentions (user_id)` | Where someone was mentioned |
| `subtasks`, `comments`, `attachments` and both history tables, by parent and order | Task details |
| `users (role_id)`, `users (department_id)`, `user_skills (skill_id)`, `role_permissions (permission_id)`, `notifications (task_id)` | Team filters and reverse lookups |

- "Live only" and "unread only" are **partial indexes**: they contain just the rows the query wants.
- Two-column primary keys already serve lookups by their first column.
- Audit columns such as `created_by_id` have no index. No screen filters by them, and users are never deleted.
- Priority has no index: four values narrow little, and other filters are used with it.
- Title search is not indexed. "Contains" searches need a trigram index (`pg_trgm`), to be added if
  measurements show a need.
- Measured with 50,000 tasks, see [PERFORMANCE.md](PERFORMANCE.md).

## Conventions

- UUID version 7 keys, generated by Prisma. They sort by time, so new rows go to the end of the index. Link
  tables use both foreign keys as their primary key.
- Tables and columns are `snake_case` in PostgreSQL and `camelCase` in TypeScript.
- Editable tables have `createdAt` and `updatedAt`. Rows that are only added or removed (history, activity,
  attachments, links) have `createdAt`. A notification's only edit is `readAt`.
- Deadlines are `DATE`; moments are `TIMESTAMPTZ`.

## Not included

- One account in several companies.
- `organizationId` on tasks. "All tasks" of a company goes through its projects. To be measured before adding a copy.
- Earlier versions of an edited comment, and the order of cards inside a board column.
