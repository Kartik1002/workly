-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "activity_action" ADD VALUE 'TIME_LOGGED';
ALTER TYPE "activity_action" ADD VALUE 'TIME_REMOVED';

-- CreateTable
CREATE TABLE "time_entries" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "minutes" INTEGER NOT NULL,
    "worked_on" DATE NOT NULL,
    "note" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "time_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "time_entries_task_id_worked_on_idx" ON "time_entries"("task_id", "worked_on" DESC);

-- CreateIndex
CREATE INDEX "time_entries_project_id_worked_on_idx" ON "time_entries"("project_id", "worked_on");

-- CreateIndex
CREATE INDEX "time_entries_user_id_worked_on_idx" ON "time_entries"("user_id", "worked_on");

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_task_id_project_id_fkey" FOREIGN KEY ("task_id", "project_id") REFERENCES "tasks"("id", "project_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One entry is about one day.
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_minutes_check" CHECK ("minutes" BETWEEN 1 AND 1440);
