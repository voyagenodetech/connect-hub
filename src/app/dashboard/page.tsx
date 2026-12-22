// app/dashboard/page.tsx  (adds the admin-managed assets)
import { auth, currentUser } from "@clerk/nextjs/server";
import { getPrisma, type LoanRecord, type WithdrawalRecord } from "@/lib/db";
import Dashboard from "@/components/dashboard";
import { hasAdminRole } from "@/lib/authz";
import { getAssetRows } from "@/lib/assets";
import type { AssetRow } from "@/lib/loan-assets";

export default async function DashboardPage() {
  const [{ userId }, user] = await Promise.all([auth(), currentUser()]);
  if (!userId) return null;

  let loans: LoanRecord[] = [];
  let kycStatus = "not started";
  let withdrawals: WithdrawalRecord[] = [];
  let assets: AssetRow[] = [];
  let dbReady = true;
  try {
    const db = getPrisma();
    const email = user?.primaryEmailAddress?.emailAddress ?? "";
    const fullName = [user?.firstName, user?.lastName]
      .filter(Boolean)
      .join(" ");
    await db.appUser.upsert({
      where: { id: userId },
      create: { id: userId, email, fullName },
      update: { email, fullName },
    });

    const [loanRows, kyc, withdrawalRows, assetRows] = await Promise.all([
      db.loanApplication.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      db.kycSubmission.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: { status: true },
      }),
      db.withdrawal.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      getAssetRows(true),
    ]);
    loans = loanRows.map((loan) => ({
      id: loan.id.toString(),
      amount: loan.amount.toString(),
      term_months: loan.termMonths,
      asset: loan.asset,
      collateral_asset: loan.collateralAsset,
      collateral_amount: loan.collateralAmount.toString(),
      wallet_address: loan.walletAddress,
      purpose: loan.purpose,
      status: loan.status,
      admin_note: loan.adminNote,
      created_at: loan.createdAt.toISOString(),
    }));
    kycStatus = kyc?.status ?? "not started";
    withdrawals = withdrawalRows.map((withdrawal) => ({
      id: withdrawal.id.toString(),
      amount: withdrawal.amount.toString(),
      asset: withdrawal.asset,
      status: withdrawal.status,
      created_at: withdrawal.createdAt.toISOString(),
    }));
    assets = assetRows;
  } catch {
    dbReady = false;
  }

  return (
    <Dashboard
      name={user?.firstName ?? "there"}
      email={user?.primaryEmailAddress?.emailAddress ?? ""}
      isAdmin={hasAdminRole(user)}
      loans={loans}
      kycStatus={kycStatus}
      withdrawals={withdrawals}
      assets={assets}
      dbReady={dbReady}
    />
  );
}
