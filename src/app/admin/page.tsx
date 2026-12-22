// app/admin/page.tsx  (adds assets, full KYC details and wallet-QR flags)
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getPrisma,
  type AdminUserRecord,
  type AdminWithdrawalRecord,
  type LoanRecord,
  type NewsRecord,
} from "@/lib/db";
import AdminDashboard from "@/components/admin-dashboard";
import { hasAdminRole } from "@/lib/authz";
import { getAssetRows } from "@/lib/assets";
import type { AssetRow } from "@/lib/loan-assets";

export default async function AdminPage() {
  const [{ userId }, user] = await Promise.all([auth(), currentUser()]);
  if (!userId) redirect("/sign-in");
  if (!hasAdminRole(user)) redirect("/dashboard");

  let loans: LoanRecord[] = [];
  let users: AdminUserRecord[] = [];
  let withdrawals: AdminWithdrawalRecord[] = [];
  let news: NewsRecord[] = [];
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

    const [loanRows, userRows, withdrawalRows, newsRows, assetRows] =
      await Promise.all([
        db.loanApplication.findMany({
          include: {
            user: { select: { fullName: true, email: true } },
            walletQr: { select: { id: true } }, // only checks it exists; the image is served by the admin route
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        db.appUser.findMany({
          include: {
            kycSubmissions: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { document: { select: { id: true, mime: true } } }, // no bytes loaded
            },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        db.withdrawal.findMany({
          include: { user: { select: { fullName: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        db.newsPost.findMany({
          where: { published: true },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        getAssetRows(false), // include disabled assets so admins can re-enable them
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
      full_name: loan.user.fullName,
      email: loan.user.email,
      has_qr: Boolean(loan.walletQr),
    }));
    users = userRows.map((account) => {
      const kyc = account.kycSubmissions[0];
      return {
        id: account.id,
        full_name: account.fullName,
        email: account.email,
        created_at: account.createdAt.toISOString(),
        kyc_status: kyc?.status ?? "not started",
        legal_name: kyc?.legalName ?? null,
        date_of_birth: kyc?.dateOfBirth.toISOString().slice(0, 10) ?? null,
        country: kyc?.country ?? null,
        kyc_id: kyc?.id.toString() ?? null,
        phone: kyc?.phone || null,
        id_type: kyc?.idType ?? null,
        ssn_last4: kyc?.ssnLast4 ?? null,
        has_ssn: Boolean(kyc?.ssnEnc),
        has_maiden: Boolean(kyc?.mothersMaidenNameEnc),
        doc_mime: kyc?.document?.mime ?? null,
        kyc_created_at: kyc?.createdAt.toISOString() ?? null,
      };
    });
    withdrawals = withdrawalRows.map((withdrawal) => ({
      id: withdrawal.id.toString(),
      amount: withdrawal.amount.toString(),
      asset: withdrawal.asset,
      wallet_address: withdrawal.walletAddress,
      status: withdrawal.status,
      created_at: withdrawal.createdAt.toISOString(),
      full_name: withdrawal.user.fullName,
      email: withdrawal.user.email,
    }));
    news = newsRows.map((post) => ({
      id: post.id.toString(),
      title: post.title,
      body: post.body,
      created_at: post.createdAt.toISOString(),
    }));
    assets = assetRows;
  } catch {
    dbReady = false;
  }

  return (
    <AdminDashboard
      name={user?.firstName ?? "Admin"}
      loans={loans}
      users={users}
      withdrawals={withdrawals}
      news={news}
      assets={assets}
      dbReady={dbReady}
    />
  );
}
