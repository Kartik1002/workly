# Performance

Measured on 2026-12-30 from a development computer, one request at a time. Each round trip to the database took 83 to 118 ms and is included. Test data: 50,000 tasks, 200,000 activities, 201 people and 20 projects.

| What | Result |
| --- | --- |
| Most endpoints | 200 to 600 ms |
| Both dashboards | About 0.5 s |
| Page 400 of the task list | 0.8 to 1.0 s |
| Database queries | At most 14 per request, and none per row |

**Not tested:** many people at the same time.

## Members' work is counted in the database

- **Initial problem:** The lists of project members and allocations loaded every task of the people on the page, only to count them.
- **Bottleneck and evidence:** `GET /allocations` took 671 ms, and 2141 ms with 100 rows. Its number of queries was small, but the answers were large.
- **Approach selected:** One SQL query that groups by person and project and returns only counts, deliverables and the most urgent tasks.
- **Implementation:** `findMemberWork` in `server/src/services/work.service.ts`, also used by `project-members.service.ts`.
- **Result:** About 400 ms, and 390 to 470 ms with 100 rows. The members of a project still took 0.9 to 1.6 s, of which about 34 ms is work in the database. The rest is distance, so the
  API should run near the database.
- **Trade-offs:** Raw SQL, which Prisma does not check. Tests cover it.

## The chart library loads only with charts

- **Initial problem:** The sidebar links to the overview, so every page loaded the overview's code in advance, with the chart library.
- **Bottleneck and evidence:** 575 to 598 kB of JavaScript on each page, transferred size, with preloading.
- **Approach selected:** `next/dynamic` for the report dashboard.
- **Implementation:** `client/src/features/dashboard/overview.tsx`.
- **Result:** 478 to 503 kB on the other pages. The overview itself went from 575 to 595 kB.
- **Trade-offs:** Managers see a loading state a little longer on their first visit.
