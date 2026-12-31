-- CreateEnum
CREATE TYPE "deadline_kind" AS ENUM ('DEADLINE', 'FORECAST');

-- AlterEnum
ALTER TYPE "activity_action" ADD VALUE 'FORECAST_CHANGED';
ALTER TYPE "activity_action" ADD VALUE 'MANAGER_CHANGED';
ALTER TYPE "activity_action" ADD VALUE 'MEMBER_ADDED';
ALTER TYPE "activity_action" ADD VALUE 'MEMBER_UPDATED';
ALTER TYPE "activity_action" ADD VALUE 'MEMBER_REMOVED';
ALTER TYPE "activity_action" ADD VALUE 'MILESTONE_ADDED';
ALTER TYPE "activity_action" ADD VALUE 'MILESTONE_UPDATED';
ALTER TYPE "activity_action" ADD VALUE 'MILESTONE_COMPLETED';
ALTER TYPE "activity_action" ADD VALUE 'MILESTONE_REOPENED';
ALTER TYPE "activity_action" ADD VALUE 'MILESTONE_DELETED';
ALTER TYPE "activity_action" ADD VALUE 'FEATURE_ADDED';
ALTER TYPE "activity_action" ADD VALUE 'FEATURE_UPDATED';
ALTER TYPE "activity_action" ADD VALUE 'FEATURE_DELETED';
ALTER TYPE "activity_action" ADD VALUE 'ARCHIVED';
ALTER TYPE "activity_action" ADD VALUE 'UNARCHIVED';

-- AlterEnum
ALTER TYPE "project_status" ADD VALUE 'AT_RISK' AFTER 'ACTIVE';
ALTER TYPE "project_status" ADD VALUE 'CANCELLED';

-- AlterEnum
ALTER TYPE "task_status" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "deadline_change_history" ADD COLUMN "kind" "deadline_kind" NOT NULL DEFAULT 'DEADLINE';

-- AlterTable
ALTER TABLE "milestones" ADD COLUMN "completed_on" DATE,
ADD COLUMN "owner_id" UUID,
ADD COLUMN "start_date" DATE;

-- AlterTable
ALTER TABLE "projects" ADD COLUMN "archived_at" TIMESTAMPTZ(3),
ADD COLUMN "archived_by_id" UUID,
ADD COLUMN "forecast_date" DATE,
ADD COLUMN "priority" "task_priority" NOT NULL DEFAULT 'MEDIUM';

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_archived_by_id_fkey" FOREIGN KEY ("archived_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_owner_id_fkey" FOREIGN KEY ("project_id", "owner_id") REFERENCES "project_members"("project_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Milestones completed before this migration have no recorded completion date. The due date, or the last
-- change if that was earlier, is the closest known one.
UPDATE "milestones" SET "completed_on" = LEAST("due_date", "updated_at"::date) WHERE "status" = 'COMPLETED';

-- Prisma's schema language cannot express check constraints.
ALTER TABLE "projects"
  ADD CONSTRAINT "projects_forecast_check" CHECK ("forecast_date" >= "start_date"),
  ADD CONSTRAINT "projects_archive_check" CHECK (("archived_at" IS NULL) = ("archived_by_id" IS NULL));
ALTER TABLE "milestones"
  ADD CONSTRAINT "milestones_dates_check" CHECK ("due_date" >= "start_date"),
  ADD CONSTRAINT "milestones_completion_check" CHECK (("status" = 'COMPLETED') = ("completed_on" IS NOT NULL));
ALTER TABLE "deadline_change_history"
  ADD CONSTRAINT "deadline_change_history_kind_check" CHECK ("kind" = 'DEADLINE' OR "project_id" IS NOT NULL);
