-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "is_demo" BOOLEAN NOT NULL DEFAULT false;

-- The sample companies that already exist, found through their made-up administrators.
UPDATE "organizations" SET "is_demo" = true WHERE "id" IN (
  SELECT "organization_id" FROM "users"
  WHERE "email" IN ('ava.lindqvist@northbeam.com', 'ananya.krishnan@kaveritechworks.com', 'iris.novak@southgate.com')
);
