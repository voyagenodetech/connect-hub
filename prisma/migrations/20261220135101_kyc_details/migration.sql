-- AlterTable
ALTER TABLE "kyc_submissions" ADD COLUMN     "id_type" TEXT,
ADD COLUMN     "mothers_maiden_name_enc" TEXT,
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ssn_enc" TEXT,
ADD COLUMN     "ssn_last4" TEXT;

-- CreateTable
CREATE TABLE "kyc_documents" (
    "id" BIGSERIAL NOT NULL,
    "kyc_id" BIGINT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kyc_documents_kyc_id_key" ON "kyc_documents"("kyc_id");

-- AddForeignKey
ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_kyc_id_fkey" FOREIGN KEY ("kyc_id") REFERENCES "kyc_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
