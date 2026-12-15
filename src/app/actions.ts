"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { hasAdminRole } from "@/lib/authz";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

async function userContext() {
  const { userId } = await auth();
  if (!userId) throw new Error("Please sign in to continue.");
  const user = await currentUser();
  if (!user) throw new Error("Your account could not be loaded.");

  const db = getPrisma();
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  await db.appUser.upsert({
    where: { id: userId },
    create: { id: userId, email, fullName },
    update: { email, fullName },
  });
  return { userId, user, db };
}

async function requireAdmin() {
  const context = await userContext();
  if (!hasAdminRole(context.user)) {
    throw new Error("Administrator access is required.");
  }
  return context;
}

export async function submitKyc(form: FormData) {
  const { userId, db } = await userContext();
  const parsed = z
    .object({
      legalName: z.string().min(2).max(120),
      dob: z.iso.date(),
      country: z.string().min(2).max(80),
    })
    .safeParse({
      legalName: text(form, "legalName"),
      dob: text(form, "dob"),
      country: text(form, "country"),
    });
  if (!parsed.success)
    throw new Error("Check your name, date of birth, and country.");

  const birthDate = new Date(`${parsed.data.dob}T00:00:00.000Z`);
  const today = new Date();
  const adultCutoff = new Date(
    Date.UTC(
      today.getUTCFullYear() - 18,
      today.getUTCMonth(),
      today.getUTCDate(),
    ),
  );
  if (birthDate > adultCutoff)
    throw new Error("You must be at least 18 to submit a loan application.");

  await db.kycSubmission.create({
    data: {
      userId,
      legalName: parsed.data.legalName,
      dateOfBirth: birthDate,
      country: parsed.data.country,
    },
  });
  revalidatePath("/dashboard");
}

export async function submitLoan(form: FormData) {
  const { userId, db } = await userContext();
  const verification = await db.kycSubmission.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });
  if (verification?.status !== "approved") {
    throw new Error(
      "Please complete identity verification and wait for approval before applying.",
    );
  }

  const parsed = z
    .object({
      amount: z.coerce.number().min(500).max(100000),
      term: z.coerce.number().int().min(3).max(24),
      asset: z.enum(["USDC", "USDT", "BTC", "ETH"]),
      collateralAsset: z.enum(["BTC", "ETH", "SOL"]),
      collateralAmount: z.coerce.number().positive().max(100000000),
      wallet: z.string().min(16).max(160),
      purpose: z.string().min(5).max(500),
    })
    .safeParse({
      amount: text(form, "amount"),
      term: text(form, "term"),
      asset: text(form, "asset"),
      collateralAsset: text(form, "collateralAsset"),
      collateralAmount: text(form, "collateralAmount"),
      wallet: text(form, "wallet"),
      purpose: text(form, "purpose"),
    });
  if (!parsed.success)
    throw new Error(
      "Check the loan amount, term, collateral, wallet address, and purpose.",
    );

  await db.loanApplication.create({
    data: {
      userId,
      amount: parsed.data.amount.toFixed(2),
      termMonths: parsed.data.term,
      asset: parsed.data.asset,
      collateralAsset: parsed.data.collateralAsset,
      collateralAmount: parsed.data.collateralAmount.toString(),
      walletAddress: parsed.data.wallet,
      purpose: parsed.data.purpose,
    },
  });
  revalidatePath("/dashboard");
  revalidatePath("/admin");
}

export async function submitWithdrawal(form: FormData) {
  const { userId, db } = await userContext();
  const parsed = z
    .object({
      amount: z.coerce.number().positive().max(100000),
      asset: z.enum(["USDC", "USDT", "BTC", "ETH"]),
      wallet: z.string().min(16).max(160),
    })
    .safeParse({
      amount: text(form, "amount"),
      asset: text(form, "asset"),
      wallet: text(form, "wallet"),
    });
  if (!parsed.success)
    throw new Error("Check the withdrawal amount, asset, and wallet address.");

  await db.$transaction(
    async (tx) => {
      const approved = await tx.loanApplication.aggregate({
        where: { userId, status: "approved" },
        _sum: { amount: true },
      });
      const reserved = await tx.withdrawal.aggregate({
        where: {
          userId,
          status: { in: ["pending", "processing", "completed"] },
        },
        _sum: { amount: true },
      });
      const available =
        Number(approved._sum.amount?.toString() ?? 0) -
        Number(reserved._sum.amount?.toString() ?? 0);
      if (parsed.data.amount > available) {
        throw new Error(
          "This request is above the amount currently available from your approved loans.",
        );
      }
      await tx.withdrawal.create({
        data: {
          userId,
          amount: parsed.data.amount.toFixed(2),
          asset: parsed.data.asset,
          walletAddress: parsed.data.wallet,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
  revalidatePath("/dashboard");
}

export async function reviewLoan(form: FormData) {
  const { db } = await requireAdmin();
  const parsed = z
    .object({
      id: z.coerce.number().int().positive(),
      status: z.enum(["approved", "declined"]),
      note: z.string().max(500),
    })
    .safeParse({
      id: text(form, "id"),
      status: text(form, "status"),
      note: text(form, "note"),
    });
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id))
    throw new Error("Invalid loan decision.");

  const result = await db.loanApplication.updateMany({
    where: { id: BigInt(parsed.data.id), status: "pending" },
    data: { status: parsed.data.status, adminNote: parsed.data.note },
  });
  if (result.count === 0)
    throw new Error(
      "This application has already been reviewed. Refresh the queue and check the latest status.",
    );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function reviewKyc(form: FormData) {
  const { db } = await requireAdmin();
  const parsed = z
    .object({
      id: z.coerce.number().int().positive(),
      status: z.enum(["approved", "rejected"]),
    })
    .safeParse({ id: text(form, "id"), status: text(form, "status") });
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id))
    throw new Error("Invalid identity review decision.");

  const result = await db.kycSubmission.updateMany({
    where: { id: BigInt(parsed.data.id), status: "pending" },
    data: { status: parsed.data.status },
  });
  if (result.count === 0)
    throw new Error("This identity submission has already been reviewed.");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function reviewWithdrawal(form: FormData) {
  const { db } = await requireAdmin();
  const parsed = z
    .object({
      id: z.coerce.number().int().positive(),
      status: z.enum(["processing", "completed", "declined"]),
    })
    .safeParse({ id: text(form, "id"), status: text(form, "status") });
  if (!parsed.success || !Number.isSafeInteger(parsed.data.id))
    throw new Error("Invalid withdrawal decision.");

  const where =
    parsed.data.status === "processing"
      ? { id: BigInt(parsed.data.id), status: "pending" }
      : parsed.data.status === "completed"
        ? { id: BigInt(parsed.data.id), status: "processing" }
        : {
            id: BigInt(parsed.data.id),
            status: { in: ["pending", "processing"] },
          };
  const result = await db.withdrawal.updateMany({
    where,
    data: { status: parsed.data.status },
  });
  if (result.count === 0)
    throw new Error(
      "This request has already changed status. Refresh and review it again.",
    );
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function publishNews(form: FormData) {
  const { userId, db } = await requireAdmin();
  const parsed = z
    .object({
      title: z.string().min(5).max(140),
      body: z.string().min(10).max(5000),
    })
    .safeParse({ title: text(form, "title"), body: text(form, "body") });
  if (!parsed.success) throw new Error("Add a title and a short news update.");

  await db.newsPost.create({
    data: {
      authorId: userId,
      title: parsed.data.title,
      body: parsed.data.body,
    },
  });
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function inviteUser(form: FormData) {
  await requireAdmin();
  const parsed = z
    .object({ email: z.email() })
    .safeParse({ email: text(form, "email") });
  if (!parsed.success) throw new Error("Enter a valid email address.");

  const clerk = await clerkClient();
  await clerk.invitations.createInvitation({
    emailAddress: parsed.data.email,
    notify: true,
  });
  revalidatePath("/admin");
}

export async function deleteUser(form: FormData) {
  const { userId, db } = await requireAdmin();
  const targetId = text(form, "userId");
  if (!targetId || targetId === userId)
    throw new Error("You cannot delete your own admin account here.");

  // Check the database relationship and preserve published posts before removing the Clerk identity.
  await db.newsPost.updateMany({
    where: { authorId: targetId },
    data: { authorId: null },
  });
  const clerk = await clerkClient();
  await clerk.users.deleteUser(targetId);
  await db.appUser.deleteMany({ where: { id: targetId } });
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function deleteNews(form: FormData) {
  const { db } = await requireAdmin();
  const parsed = z.coerce.number().int().positive().safeParse(text(form, "id"));
  if (!parsed.success || !Number.isSafeInteger(parsed.data))
    throw new Error("Invalid news post.");
  await db.newsPost.deleteMany({ where: { id: BigInt(parsed.data) } });
  revalidatePath("/");
  revalidatePath("/admin");
}
