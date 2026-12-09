import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

const cancelSchema = z.object({
  reason: z.string().trim().min(2, "Cancellation reason is required").max(255),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  try {
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Reason is required" },
        { status: 400 }
      );
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.query<RowDataPacket[]>(
        "SELECT id, status, customer_id, order_number FROM orders WHERE id = ? AND tenant_id = ? LIMIT 1",
        [orderId, auth.tenant.id]
      );
      if (rows.length === 0) {
        throw new Error("Order not found");
      }
      if (rows[0].status === "cancelled") {
        throw new Error("Order is already cancelled");
      }

      await conn.execute(
        `UPDATE orders
         SET status = 'cancelled', cancel_reason = ?, cancelled_by = ?, cancelled_at = CURRENT_TIMESTAMP
         WHERE id = ? AND tenant_id = ?`,
        [parsed.data.reason, auth.user.userId, orderId, auth.tenant.id]
      );

      if (rows[0].customer_id) {
        await conn.execute(
          "DELETE FROM customer_ledger WHERE tenant_id = ? AND order_id = ? AND type = 'credit_sale'",
          [auth.tenant.id, orderId]
        );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Cancel order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to cancel order" },
      { status: 400 }
    );
  }
}
