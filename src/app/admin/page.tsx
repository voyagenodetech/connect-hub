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

export default async function AdminPage() {
  const [{ userId }, user] = await Promise.all([auth(), currentUser()]);
  if (!userId) redirect("/sign-in");
  if (!hasAdminRole(user)) redirect("/dashboard");

  let loans: LoanRecord[] = [];
  let users: AdminUserRecord[] = [];
  let withdrawals: AdminWithdrawalRecord[] = [];
  let news: NewsRecord[] = [];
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

    const [loanRows, userRows, withdrawalRows, newsRows] = await Promise.all([
      db.loanApplication.findMany({
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      db.appUser.findMany({
        include: {
          kycSubmissions: { orderBy: { createdAt: "desc" }, take: 1 },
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
      dbReady={dbReady}
    />
  );
}
