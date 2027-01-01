-- CreateTable
CREATE TABLE "company_sign_ups" (
    "email" CITEXT NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_sign_ups_pkey" PRIMARY KEY ("email")
);

-- CreateIndex
CREATE UNIQUE INDEX "company_sign_ups_token_hash_key" ON "company_sign_ups"("token_hash");

-- CreateIndex
CREATE INDEX "company_sign_ups_expires_at_idx" ON "company_sign_ups"("expires_at");

