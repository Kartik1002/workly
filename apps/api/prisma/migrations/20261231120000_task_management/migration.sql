-- Priorities: "Urgent" is now called "Critical", for tasks and projects.
ALTER TYPE "task_priority" RENAME VALUE 'URGENT' TO 'CRITICAL';
UPDATE "activities" SET "detail" = 'CRITICAL' WHERE "action" = 'PRIORITY_CHANGED' AND "detail" = 'URGENT';

ALTER TYPE "task_status" ADD VALUE 'BLOCKED' AFTER 'TESTING';

ALTER TYPE "activity_action" ADD VALUE 'ASSIGNEE_CHANGED';
ALTER TYPE "activity_action" ADD VALUE 'REVIEWER_CHANGED';
ALTER TYPE "activity_action" ADD VALUE 'COLLABORATOR_ADDED';
ALTER TYPE "activity_action" ADD VALUE 'COLLABORATOR_REMOVED';
ALTER TYPE "activity_action" ADD VALUE 'SUBTASK_UPDATED';
ALTER TYPE "activity_action" ADD VALUE 'SUBTASK_DELETED';

CREATE TYPE "task_type" AS ENUM ('TASK', 'BUG', 'IMPROVEMENT', 'DESIGN', 'TEST', 'DOCUMENTATION');
CREATE TYPE "subtask_status" AS ENUM ('TODO', 'IN_PROGRESS', 'COMPLETED');

-- Tasks: type, reviewer and estimate.
ALTER TABLE "tasks" ADD COLUMN "type" "task_type" NOT NULL DEFAULT 'TASK',
  ADD COLUMN "estimate_minutes" INTEGER,
  ADD COLUMN "reviewer_id" UUID;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_reviewer_id_fkey" FOREIGN KEY ("project_id", "reviewer_id") REFERENCES "project_members"("project_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "tasks_reviewer_id_status_idx" ON "tasks"("reviewer_id", "status") WHERE (deleted_at IS NULL);

-- Subtasks: an owner from the project, and a status instead of a yes or no. Existing rows keep their meaning.
ALTER TABLE "subtasks" ADD COLUMN "project_id" UUID,
  ADD COLUMN "owner_id" UUID,
  ADD COLUMN "status" "subtask_status" NOT NULL DEFAULT 'TODO';
UPDATE "subtasks" SET
  "project_id" = (SELECT "project_id" FROM "tasks" WHERE "tasks"."id" = "subtasks"."task_id"),
  "status" = CASE WHEN "is_completed" THEN 'COMPLETED' ELSE 'TODO' END::"subtask_status";
ALTER TABLE "subtasks" ALTER COLUMN "project_id" SET NOT NULL,
  DROP COLUMN "is_completed",
  DROP CONSTRAINT "subtasks_task_id_fkey";
ALTER TABLE "subtasks" ADD CONSTRAINT "subtasks_task_id_project_id_fkey" FOREIGN KEY ("task_id", "project_id") REFERENCES "tasks"("id", "project_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subtasks" ADD CONSTRAINT "subtasks_project_id_owner_id_fkey" FOREIGN KEY ("project_id", "owner_id") REFERENCES "project_members"("project_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "subtasks_project_id_owner_id_idx" ON "subtasks"("project_id", "owner_id");

-- Rules that Prisma's schema cannot express.
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_estimate_check" CHECK ("estimate_minutes" > 0);
