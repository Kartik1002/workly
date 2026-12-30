-- A skill that someone has can no longer be deleted: the foreign key changes from CASCADE to RESTRICT.
ALTER TABLE "user_skills" DROP CONSTRAINT "user_skills_skill_id_organization_id_fkey";
ALTER TABLE "user_skills" ADD CONSTRAINT "user_skills_skill_id_organization_id_fkey" FOREIGN KEY ("skill_id", "organization_id") REFERENCES "skills"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "project_members" ADD COLUMN     "allocation_percent" SMALLINT;

-- CreateTable
CREATE TABLE "user_avatars" (
    "user_id" UUID NOT NULL,
    "mime_type" VARCHAR(20) NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_avatars_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "user_avatars" ADD CONSTRAINT "user_avatars_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prisma's schema language cannot express check constraints.
ALTER TABLE "project_members"
  ADD CONSTRAINT "project_members_allocation_check" CHECK ("allocation_percent" BETWEEN 1 AND 100);
ALTER TABLE "user_avatars"
  ADD CONSTRAINT "user_avatars_type_check" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp')),
  ADD CONSTRAINT "user_avatars_size_check" CHECK (octet_length("data") BETWEEN 1 AND 262144);
