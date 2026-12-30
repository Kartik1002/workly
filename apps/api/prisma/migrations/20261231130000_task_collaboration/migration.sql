ALTER TYPE "activity_action" ADD VALUE 'COMPLETED';
ALTER TYPE "activity_action" ADD VALUE 'REOPENED';
ALTER TYPE "activity_action" ADD VALUE 'COMMENT_DELETED';

-- Old value of a change. Earlier events did not record it and keep null.
ALTER TABLE "activities" ADD COLUMN "previous" VARCHAR(500);

CREATE TABLE "comment_mentions" (
    "comment_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_mentions_pkey" PRIMARY KEY ("comment_id","user_id")
);
CREATE INDEX "comment_mentions_user_id_idx" ON "comment_mentions"("user_id");
ALTER TABLE "comment_mentions" ADD CONSTRAINT "comment_mentions_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comment_mentions" ADD CONSTRAINT "comment_mentions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Nothing could edit a comment until now, so any difference comes from how the row was inserted. A later
-- "updated_at" now means that the author changed the text.
UPDATE "comments" SET "updated_at" = "created_at";
