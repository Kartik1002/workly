-- AlterEnum: PostgreSQL cannot use a new value in the transaction that adds it. Nothing below does.
ALTER TYPE "notification_type" ADD VALUE 'COLLABORATOR_ADDED';
ALTER TYPE "notification_type" ADD VALUE 'DEADLINE_CHANGED';
ALTER TYPE "notification_type" ADD VALUE 'COMPLETED';
ALTER TYPE "notification_type" ADD VALUE 'REOPENED';
ALTER TYPE "notification_type" ADD VALUE 'MILESTONE_DUE';

-- The only rows so far are sample data. Each belongs to a task, which gives them their description and project.
ALTER TABLE "notifications" RENAME COLUMN "message" TO "title";
ALTER TABLE "notifications" ALTER COLUMN "title" SET DATA TYPE VARCHAR(200);
ALTER TABLE "notifications"
  ADD COLUMN "description" VARCHAR(500),
  ADD COLUMN "project_id" UUID,
  ADD COLUMN "dedupe_key" VARCHAR(120);

UPDATE "notifications" AS n
SET
  "title" = left(
    CASE n."type"
      WHEN 'ASSIGNED' THEN coalesce(a."name", 'Someone') || ' assigned you a task'
      WHEN 'MENTIONED' THEN coalesce(a."name", 'Someone') || ' mentioned you in a comment'
      WHEN 'COMMENTED' THEN coalesce(a."name", 'Someone') || ' commented on a task'
      WHEN 'STATUS_CHANGED' THEN coalesce(a."name", 'Someone') || ' changed the status of a task'
      WHEN 'DUE_SOON' THEN 'A task is due soon'
      ELSE 'A task is overdue'
    END, 200),
  "description" = p."key" || '-' || t."number" || ' ' || t."title",
  "project_id" = t."project_id"
FROM "tasks" AS t
JOIN "projects" AS p ON p."id" = t."project_id", "notifications" AS source
LEFT JOIN "users" AS a ON a."id" = source."actor_id"
WHERE source."id" = n."id" AND t."id" = n."task_id";

ALTER TABLE "notifications"
  ALTER COLUMN "description" SET NOT NULL,
  ALTER COLUMN "project_id" SET NOT NULL;

-- DropForeignKey: replaced below by one that also checks the project.
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_task_id_fkey";

-- CreateIndex: the same reminder reaches the same person once, even when two servers send it at the same moment.
CREATE UNIQUE INDEX "notifications_recipient_id_dedupe_key_key" ON "notifications"("recipient_id", "dedupe_key");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_task_id_project_id_fkey" FOREIGN KEY ("task_id", "project_id") REFERENCES "tasks"("id", "project_id") ON DELETE CASCADE ON UPDATE CASCADE;
