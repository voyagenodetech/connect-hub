// app/api/admin/kyc-document/[id]/route.ts  (replaces v6: adds an audit log entry)
// Admin-only. [id] is the KYC submission id.
import { auth, currentUser } from "@clerk/nextjs/server";
import { getPrisma } from "@/lib/db";
import { hasAdminRole } from "@/lib/authz";
import { decryptBuffer } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const [{ userId }, user] = await Promise.all([auth(), currentUser()]);
  // Same response for "not signed in", "not an admin" and "doesn't exist", so nothing leaks.
  if (!userId || !hasAdminRole(user))
    return new Response("Not found", { status: 404 });

  const { id } = await ctx.params;
  if (!/^\d{1,18}$/.test(id)) return new Response("Not found", { status: 404 });

  const db = getPrisma();
  const doc = await db.kycDocument.findUnique({ where: { kycId: BigInt(id) } });
  if (!doc) return new Response("Not found", { status: 404 });

  // Fail closed: if we can't record the access, we don't show the document.
  try {
    await db.auditLog.create({
      data: { actorId: userId, action: "kyc.document.view", targetId: id },
    });
  } catch {
    return new Response("Audit log unavailable.", { status: 500 });
  }

  let bytes: Buffer;
  try {
    bytes = decryptBuffer(Buffer.from(doc.data));
  } catch {
    return new Response("This document could not be decrypted.", {
      status: 500,
    });
  }

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
