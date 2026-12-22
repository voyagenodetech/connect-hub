import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var vaultlinePrisma: PrismaClient | undefined;
}

export function getPrisma() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "Database is not configured. Add DATABASE_URL to .env.local and run the Prisma migration.",
    );
  }

  if (!globalThis.vaultlinePrisma) {
    const adapter = new PrismaPg({ connectionString });
    globalThis.vaultlinePrisma = new PrismaClient({ adapter });
  }
  return globalThis.vaultlinePrisma;
}

export type LoanRecord = {
  id: string;
  amount: string;
  term_months: number;
  asset: string;
  collateral_asset: string;
  collateral_amount: string;
  wallet_address: string;
  purpose: string;
  status: string;
  admin_note: string;
  created_at: string;
  full_name?: string;
  email?: string;
  has_qr?: boolean;
};

export type NewsRecord = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};
export type WithdrawalRecord = {
  id: string;
  amount: string;
  asset: string;
  status: string;
  created_at: string;
};
export type AdminUserRecord = {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  kyc_status: string;
  legal_name: string | null;
  date_of_birth: string | null;
  country: string | null;
  kyc_id: string | null;
  phone: string | null;
  id_type: string | null;
  ssn_last4: string | null;
  has_document: boolean;
  has_ssn: boolean;
  has_maiden: boolean;
  doc_mime: string | null;
  kyc_created_at: string | null;
};
export type AdminWithdrawalRecord = {
  id: string;
  amount: string;
  asset: string;
  wallet_address: string;
  status: string;
  created_at: string;
  full_name: string;
  email: string;
};
