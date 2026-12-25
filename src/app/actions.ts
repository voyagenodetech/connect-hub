"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { hasAdminRole } from "@/lib/authz";
import { COUNTRIES } from "@/lib/countries";
import { decryptText, encryptBuffer, encryptText } from "@/lib/crypto";
import { LOAN_LIMITS, MAX_ASSETS } from "@/lib/loan-config";
import { STARTER_ASSETS } from "@/lib/starter-assets";
import type { ActionResult } from "@/lib/action-result";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const flag = (fd: FormData, key: string) => fd.get(key) === "on";
const blank = (fd: FormData, key: string) => (text(fd, key) === "" ? undefined : text(fd, key));

/** Errors whose message is safe and useful to show to the person using the app. */
class UserError extends Error {}

/**
 * Runs an action body and turns any error into a returned value.
 * UserError messages are shown as they are. Anything unexpected is logged on the server and the
 * person sees a generic message (so internal details never leak, and nothing gets masked as #441).
 */
async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error("[server action failed]", err instanceof Error ? `${err.name}: ${err.message}`.slice(0, 500) : String(err));
    return { ok: false, error: "Something went wrong on our side. Please try again in a moment." };
  }
}

/* ───────── file helpers ───────── */

// Must match the options in components/kyc-panel.tsx exactly (note the curly apostrophe).
const ID_TYPES = ["Passport", "Driver’s license", "National ID card", "Residence permit"] as const;
const MAX_ID_BYTES = 8 * 1024 * 1024;
const MAX_QR_BYTES = 4 * 1024 * 1024;
const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

/** Real file type from the first bytes, not from the browser's label. */
function sniffMime(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  return null;
}

/** Rejects SSNs that can never be issued (000, 666, 9xx area; 00 group; 0000 serial). */
function validSsn(d: string) {
  const area = d.slice(0, 3);
  const group = d.slice(3, 5);
  const serial = d.slice(5);
  return area !== "000" && area !== "666" && area[0] !== "9" && group !== "00" && serial !== "0000";
}

/* ───────── auth helpers ───────── */

async function userContext() {
  const { userId } = await auth();
  if (!userId) throw new UserError("Please sign in to continue.");
  const user = await currentUser();
  if (!user) throw new UserError("Your account could not be loaded.");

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
    throw new UserError("Administrator access is required.");
  }
  return context;
}

/* ═════════ KYC ═════════ */

export async function submitKyc(form: FormData) {
  return run(async () => {
    const { userId, db } = await userContext();

    const latest = await db.kycSubmission.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });
    if (latest?.status === "approved") throw new UserError("Your identity is already verified.");

    const parsed = z
      .object({
        legalName: z.string().min(2).max(120),
        dob: z.iso.date(),
        country: z.enum(COUNTRIES),
        phone: z.string().regex(PHONE_RE),
        mothersMaidenName: z.string().min(2).max(80),
        idType: z.enum(ID_TYPES),
        ssn: z.string().regex(/^\d{9}$/).optional(),
      })
      .safeParse({
        legalName: text(form, "legalName"),
        dob: text(form, "dob"),
        country: text(form, "country"),
        phone: text(form, "phone"),
        mothersMaidenName: text(form, "mothersMaidenName"),
        idType: text(form, "idType"),
        ssn: text(form, "ssn").replace(/\D/g, "") || undefined,
      });
    if (!parsed.success)
      throw new UserError("Check your name, date of birth, country, phone number, and ID details.");
    const data = parsed.data;

    const isUS = data.country === "United States";
    if (isUS && (!data.ssn || !validSsn(data.ssn)))
      throw new UserError("Please enter a valid 9-digit Social Security Number.");
    const ssn = isUS ? data.ssn! : null;

    const birthDate = new Date(`${data.dob}T00:00:00.000Z`);
    const today = new Date();
    const adultCutoff = new Date(
      Date.UTC(today.getUTCFullYear() - 18, today.getUTCMonth(), today.getUTCDate()),
    );
    if (birthDate > adultCutoff)
      throw new UserError("You must be at least 18 to submit a loan application.");

    const file = form.get("idDocument");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Please upload your government ID.");
    if (file.size > MAX_ID_BYTES) throw new UserError("Your ID file is too large. The limit is 8 MB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime || mime === "image/webp") throw new UserError("Please upload your ID as a JPG, PNG or PDF.");

    await db.kycSubmission.create({
      data: {
        userId,
        legalName: data.legalName,
        dateOfBirth: birthDate,
        country: data.country,
        phone: data.phone,
        idType: data.idType,
        mothersMaidenNameEnc: encryptText(data.mothersMaidenName),
        ssnEnc: ssn ? encryptText(ssn) : null,
        ssnLast4: ssn ? ssn.slice(-4) : null,
        document: { create: { mime, data: Uint8Array.from(encryptBuffer(bytes)) } },
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/admin");
  });
}

/** Admin only. Decrypts the sensitive KYC fields and writes an audit log entry. */
export async function revealKycSecrets(kycId: string) {
  return run(async () => {
    const { userId, db } = await requireAdmin();
    if (!/^\d{1,18}$/.test(kycId)) throw new UserError("Invalid submission.");
    const k = await db.kycSubmission.findUnique({
      where: { id: BigInt(kycId) },
      select: { ssnEnc: true, mothersMaidenNameEnc: true },
    });
    if (!k) throw new UserError("Submission not found.");
    await db.auditLog.create({ data: { actorId: userId, action: "kyc.reveal", targetId: kycId } });
    return {
      ssn: k.ssnEnc ? decryptText(k.ssnEnc) : null,
      mothersMaidenName: k.mothersMaidenNameEnc ? decryptText(k.mothersMaidenNameEnc) : null,
    };
  });
}

/* ═════════ Loans ═════════ */

export async function submitLoan(form: FormData) {
  return run(async () => {
    const { userId, db } = await userContext();
    const verification = await db.kycSubmission.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });
    if (verification?.status !== "approved") {
      throw new UserError(
        "Please complete identity verification and wait for approval before applying.",
      );
    }

    // Which assets can be borrowed / pledged is decided by the admin-managed assets table.
    const assets = await db.asset.findMany({
      where: { enabled: true },
      select: { id: true, borrowable: true, collateral: true },
    });
    const borrowIds = assets.filter((a) => a.borrowable).map((a) => a.id);
    const collateralIds = assets.filter((a) => a.collateral).map((a) => a.id);
    if (!borrowIds.length || !collateralIds.length)
      throw new UserError("Loans are not available right now. Please try again later.");

    const terms = LOAN_LIMITS.terms as readonly number[];
    const parsed = z
      .object({
        amount: z.coerce.number().min(LOAN_LIMITS.min).max(LOAN_LIMITS.max),
        term: z.coerce.number().int().refine((t) => terms.includes(t)),
        asset: z.string().refine((v) => borrowIds.includes(v)),
        collateralAsset: z.string().refine((v) => collateralIds.includes(v)),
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
      throw new UserError(
        "Check the loan amount ($50,000 to $1,000,000), term, assets, collateral, wallet address, and purpose.",
      );

    // Optional wallet QR code image, stored next to the application so admins can compare it with the address.
    let qr: { mime: string; bytes: Buffer } | null = null;
    const qrFile = form.get("walletQr");
    if (qrFile instanceof File && qrFile.size > 0) {
      if (qrFile.size > MAX_QR_BYTES) throw new UserError("The QR code image is too large (4 MB maximum).");
      const bytes = Buffer.from(await qrFile.arrayBuffer());
      const mime = sniffMime(bytes);
      if (!mime || mime === "application/pdf") throw new UserError("Please upload the QR code as a PNG, JPG or WebP image.");
      qr = { mime, bytes };
    }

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
        walletQr: qr ? { create: { mime: qr.mime, data: Uint8Array.from(qr.bytes) } } : undefined,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/admin");
  });
}

export async function submitWithdrawal(form: FormData) {
  return run(async () => {
    const { userId, db } = await userContext();
    const assets = await db.asset.findMany({ where: { enabled: true, borrowable: true }, select: { id: true } });
    const ids = assets.map((a) => a.id);
    const parsed = z
      .object({
        amount: z.coerce.number().positive().max(LOAN_LIMITS.max),
        asset: z.string().refine((v) => ids.includes(v)),
        wallet: z.string().min(16).max(160),
      })
      .safeParse({
        amount: text(form, "amount"),
        asset: text(form, "asset"),
        wallet: text(form, "wallet"),
      });
    if (!parsed.success)
      throw new UserError("Check the withdrawal amount, asset, and wallet address.");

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
          throw new UserError(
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
  });
}

/* ═════════ Admin: reviews ═════════ */

export async function reviewLoan(form: FormData) {
  return run(async () => {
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
      throw new UserError("Invalid loan decision.");

    const result = await db.loanApplication.updateMany({
      where: { id: BigInt(parsed.data.id), status: "pending" },
      data: { status: parsed.data.status, adminNote: parsed.data.note },
    });
    if (result.count === 0)
      throw new UserError(
        "This application has already been reviewed. Refresh the queue and check the latest status.",
      );
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

export async function reviewKyc(form: FormData) {
  return run(async () => {
    const { db } = await requireAdmin();
    const parsed = z
      .object({
        id: z.coerce.number().int().positive(),
        status: z.enum(["approved", "rejected"]),
      })
      .safeParse({ id: text(form, "id"), status: text(form, "status") });
    if (!parsed.success || !Number.isSafeInteger(parsed.data.id))
      throw new UserError("Invalid identity review decision.");

    const result = await db.kycSubmission.updateMany({
      where: { id: BigInt(parsed.data.id), status: "pending" },
      data: { status: parsed.data.status },
    });
    if (result.count === 0)
      throw new UserError("This identity submission has already been reviewed.");
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

export async function reviewWithdrawal(form: FormData) {
  return run(async () => {
    const { db } = await requireAdmin();
    const parsed = z
      .object({
        id: z.coerce.number().int().positive(),
        status: z.enum(["processing", "completed", "declined"]),
      })
      .safeParse({ id: text(form, "id"), status: text(form, "status") });
    if (!parsed.success || !Number.isSafeInteger(parsed.data.id))
      throw new UserError("Invalid withdrawal decision.");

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
      throw new UserError(
        "This request has already changed status. Refresh and review it again.",
      );
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

/* ═════════ Admin: assets ═════════ */

const assetSchema = z.object({
  id: z.string().regex(/^[A-Z0-9]{2,10}$/, "symbol"),
  name: z.string().min(2).max(60),
  glyph: z.string().max(3),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  category: z.enum(["crypto", "stablecoin"]),
  network: z.string().max(60),
  coingeckoId: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  fixedPrice: z.coerce.number().positive().max(1e9).optional(),
  supplied: z.coerce.number().min(0).max(1e15),
  borrowed: z.coerce.number().min(0).max(1e15),
  supplyApy: z.coerce.number().min(0).max(1000),
  borrowApr: z.coerce.number().min(0).max(1000),
  maxLtv: z.coerce.number().min(0).max(100),
  liqThreshold: z.coerce.number().min(0).max(100),
  liqPenalty: z.coerce.number().min(0).max(100),
  addressFormat: z.enum(["evm", "btc", "other"]),
  sortOrder: z.coerce.number().int().min(0).max(10000),
});

export async function saveAsset(form: FormData) {
  return run(async () => {
    const { db } = await requireAdmin();
    const mode = text(form, "mode") === "edit" ? "edit" : "create";
    const parsed = assetSchema.safeParse({
      id: text(form, "id").toUpperCase(),
      name: text(form, "name"),
      glyph: text(form, "glyph"),
      color: text(form, "color") || "#6366f1",
      category: text(form, "category") || "crypto",
      network: text(form, "network"),
      coingeckoId: blank(form, "coingeckoId")?.toLowerCase(),
      fixedPrice: blank(form, "fixedPrice"),
      supplied: text(form, "supplied") || "0",
      borrowed: text(form, "borrowed") || "0",
      supplyApy: text(form, "supplyApy") || "0",
      borrowApr: text(form, "borrowApr") || "0",
      maxLtv: text(form, "maxLtv") || "0",
      liqThreshold: text(form, "liqThreshold") || "0",
      liqPenalty: text(form, "liqPenalty") || "0",
      addressFormat: text(form, "addressFormat") || "other",
      sortOrder: text(form, "sortOrder") || "0",
    });
    if (!parsed.success) {
      const field = String(parsed.error.issues[0]?.path[0] ?? "form");
      throw new UserError(`Check the “${field}” field.`);
    }
    const d = parsed.data;
    const borrowable = flag(form, "borrowable");
    const collateral = flag(form, "collateral");
    const enabled = flag(form, "enabled");

    if (d.borrowed > d.supplied) throw new UserError("Total borrowed can’t be higher than total supplied.");
    if (collateral && !d.coingeckoId && !d.fixedPrice)
      throw new UserError("A collateral asset needs a CoinGecko id or a fixed price so it can be valued.");
    if (collateral && d.liqThreshold < d.maxLtv)
      throw new UserError("The liquidation threshold should be at or above the max LTV.");

    const { id, coingeckoId, fixedPrice, ...rest } = d;
    const data = {
      ...rest,
      coingeckoId: coingeckoId ?? null,
      fixedPrice: fixedPrice === undefined ? null : String(fixedPrice),
      supplied: String(d.supplied),
      borrowed: String(d.borrowed),
      supplyApy: String(d.supplyApy),
      borrowApr: String(d.borrowApr),
      maxLtv: String(d.maxLtv),
      liqThreshold: String(d.liqThreshold),
      liqPenalty: String(d.liqPenalty),
      borrowable,
      collateral,
      enabled,
    };

    const existing = await db.asset.findUnique({ where: { id }, select: { id: true } });
    if (mode === "create") {
      if (existing) throw new UserError("An asset with that symbol already exists.");
      if ((await db.asset.count()) >= MAX_ASSETS)
        throw new UserError(`You can have up to ${MAX_ASSETS} assets. Delete one to add another.`);
      await db.asset.create({ data: { id, ...data } });
    } else {
      if (!existing) throw new UserError("That asset no longer exists. Refresh and try again.");
      await db.asset.update({ where: { id }, data });
    }
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

export async function deleteAsset(form: FormData) {
  return run(async () => {
    const { db } = await requireAdmin();
    const id = text(form, "id").toUpperCase();
    if (!/^[A-Z0-9]{2,10}$/.test(id)) throw new UserError("Invalid asset.");
    await db.asset.deleteMany({ where: { id } });
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

export async function seedAssets() {
  return run(async () => {
    const { db } = await requireAdmin();
    if ((await db.asset.count()) > 0) throw new UserError("Assets already exist. Delete them first to reload the starter list.");
    await db.asset.createMany({
      data: STARTER_ASSETS.map((a, i) => ({
        id: a.id,
        name: a.name,
        glyph: a.glyph,
        color: a.color,
        category: a.category,
        network: a.network,
        coingeckoId: a.coingeckoId,
        fixedPrice: a.fixedPrice === undefined ? null : String(a.fixedPrice),
        supplied: String(a.supplied),
        borrowed: String(a.borrowed),
        supplyApy: String(a.supplyApy),
        borrowApr: String(a.borrowApr),
        borrowable: true,
        collateral: a.collateral,
        maxLtv: String(a.maxLtv),
        liqThreshold: String(a.liqThreshold),
        liqPenalty: String(a.liqPenalty),
        addressFormat: a.addressFormat,
        enabled: true,
        sortOrder: i,
      })),
    });
    revalidatePath("/admin");
    revalidatePath("/dashboard");
  });
}

/* ═════════ Admin: content & users ═════════ */

export async function publishNews(form: FormData) {
  return run(async () => {
    const { userId, db } = await requireAdmin();
    const parsed = z
      .object({
        title: z.string().min(5).max(140),
        body: z.string().min(10).max(5000),
      })
      .safeParse({ title: text(form, "title"), body: text(form, "body") });
    if (!parsed.success) throw new UserError("Add a title and a short news update.");

    await db.newsPost.create({
      data: {
        authorId: userId,
        title: parsed.data.title,
        body: parsed.data.body,
      },
    });
    revalidatePath("/");
    revalidatePath("/admin");
  });
}

export async function inviteUser(form: FormData) {
  return run(async () => {
    await requireAdmin();
    const parsed = z
      .object({ email: z.email() })
      .safeParse({ email: text(form, "email") });
    if (!parsed.success) throw new UserError("Enter a valid email address.");

    const clerk = await clerkClient();
    await clerk.invitations.createInvitation({
      emailAddress: parsed.data.email,
      notify: true,
    });
    revalidatePath("/admin");
  });
}

export async function deleteUser(form: FormData) {
  return run(async () => {
    const { userId, db } = await requireAdmin();
    const targetId = text(form, "userId");
    if (!targetId || targetId === userId)
      throw new UserError("You cannot delete your own admin account here.");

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
  });
}

export async function deleteNews(form: FormData) {
  return run(async () => {
    const { db } = await requireAdmin();
    const parsed = z.coerce.number().int().positive().safeParse(text(form, "id"));
    if (!parsed.success || !Number.isSafeInteger(parsed.data))
      throw new UserError("Invalid news post.");
    await db.newsPost.deleteMany({ where: { id: BigInt(parsed.data) } });
    revalidatePath("/");
    revalidatePath("/admin");
  });
}