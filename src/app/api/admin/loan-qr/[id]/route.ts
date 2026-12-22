// app/api/admin/loan-qr/[id]/route.ts
// Admin-only. [id] is the loan application id. Serves the QR image the borrower uploaded.
import { auth, currentUser } from "@clerk/nextjs/server";
import { getPrisma } from "@/lib/db";
import { hasAdminRole } from "@/lib/authz";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const [{ userId }, user] = await Promise.all([auth(), currentUser()]);
  if (!userId || !hasAdminRole(user))
    return new Response("Not found", { status: 404 });

  const { id } = await ctx.params;
  if (!/^\d{1,18}$/.test(id)) return new Response("Not found", { status: 404 });

  const qr = await getPrisma().loanWalletQr.findUnique({
    where: { loanId: BigInt(id) },
  });
  if (!qr) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(qr.data), {
    headers: {
      "Content-Type": qr.mime,
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
