-- CreateTable
CREATE TABLE "loan_wallet_qrs" (
    "id" BIGSERIAL NOT NULL,
    "loan_id" BIGINT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_wallet_qrs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "glyph" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "category" TEXT NOT NULL DEFAULT 'crypto',
    "network" TEXT NOT NULL DEFAULT '',
    "coingecko_id" TEXT,
    "fixed_price" DECIMAL(20,8),
    "supplied" DECIMAL(28,8) NOT NULL DEFAULT 0,
    "borrowed" DECIMAL(28,8) NOT NULL DEFAULT 0,
    "supply_apy" DECIMAL(8,3) NOT NULL DEFAULT 0,
    "borrow_apr" DECIMAL(8,3) NOT NULL DEFAULT 8.9,
    "borrowable" BOOLEAN NOT NULL DEFAULT true,
    "collateral" BOOLEAN NOT NULL DEFAULT false,
    "max_ltv" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "liq_threshold" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "liq_penalty" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "address_format" TEXT NOT NULL DEFAULT 'other',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loan_wallet_qrs_loan_id_key" ON "loan_wallet_qrs"("loan_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_idx" ON "audit_logs"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "loan_wallet_qrs" ADD CONSTRAINT "loan_wallet_qrs_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
