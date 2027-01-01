-- People sign in with email and password only. The accounts at Google and GitHub are not needed any more.

-- DropForeignKey
ALTER TABLE "oauth_accounts" DROP CONSTRAINT "oauth_accounts_user_id_fkey";

-- DropTable
DROP TABLE "oauth_accounts";

-- DropEnum
DROP TYPE "oauth_provider";
