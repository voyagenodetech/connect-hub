CREATE TABLE "app_users" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL DEFAULT '',
  "full_name" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "app_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "kyc_submissions" (
  "id" BIGSERIAL NOT NULL,
  "user_id" TEXT NOT NULL,
  "legal_name" TEXT NOT NULL,
  "date_of_birth" DATE NOT NULL,
  "country" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kyc_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "kyc_submissions_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected'))
);

CREATE TABLE "loan_applications" (
  "id" BIGSERIAL NOT NULL,
  "user_id" TEXT NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "term_months" INTEGER NOT NULL,
  "asset" TEXT NOT NULL,
  "collateral_asset" TEXT NOT NULL,
  "collateral_amount" DECIMAL(20,8) NOT NULL,
  "wallet_address" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "admin_note" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "loan_applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "loan_applications_amount_check" CHECK ("amount" BETWEEN 500 AND 100000),
  CONSTRAINT "loan_applications_term_check" CHECK ("term_months" BETWEEN 3 AND 24),
  CONSTRAINT "loan_applications_collateral_check" CHECK ("collateral_amount" > 0),
  CONSTRAINT "loan_applications_status_check" CHECK ("status" IN ('pending', 'approved', 'declined'))
);

CREATE TABLE "withdrawals" (
  "id" BIGSERIAL NOT NULL,
  "user_id" TEXT NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "asset" TEXT NOT NULL,
  "wallet_address" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "withdrawals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "withdrawals_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "withdrawals_status_check" CHECK ("status" IN ('pending', 'processing', 'completed', 'declined'))
);

CREATE TABLE "news_posts" (
  "id" BIGSERIAL NOT NULL,
  "author_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "published" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "news_posts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kyc_submissions_user_created_idx" ON "kyc_submissions"("user_id", "created_at" DESC);
CREATE INDEX "loan_applications_user_created_idx" ON "loan_applications"("user_id", "created_at" DESC);
CREATE INDEX "withdrawals_user_created_idx" ON "withdrawals"("user_id", "created_at" DESC);
CREATE INDEX "news_posts_published_idx" ON "news_posts"("published", "created_at" DESC);

ALTER TABLE "kyc_submissions" ADD CONSTRAINT "kyc_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "news_posts" ADD CONSTRAINT "news_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "app_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
