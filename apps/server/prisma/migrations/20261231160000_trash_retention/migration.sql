-- AlterTable
ALTER TABLE "organizations"
  ADD COLUMN "trash_retention_days" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "trash_retention_changed_at" TIMESTAMPTZ(3),
  ADD COLUMN "trash_retention_changed_by_id" UUID,
  ADD CONSTRAINT "organizations_trash_retention_check" CHECK ("trash_retention_days" IN (15, 30));

-- CreateTable
CREATE TABLE "file_deletions" (
    "storage_key" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_deletions_pkey" PRIMARY KEY ("storage_key")
);

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_trash_retention_changed_by_id_fkey" FOREIGN KEY ("trash_retention_changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Two new permissions. Existing companies get them here, so that a release needs no second step. Only administrators
-- receive them, like in new companies.
INSERT INTO "permissions" ("id", "key", "description") VALUES
  (gen_random_uuid(), 'organization:manage', 'Change company settings, such as how long the trash is kept'),
  (gen_random_uuid(), 'task:purge', 'Permanently delete tasks from the trash')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" AS r CROSS JOIN "permissions" AS p
WHERE r."key" = 'ADMIN' AND p."key" IN ('organization:manage', 'task:purge')
ON CONFLICT DO NOTHING;
