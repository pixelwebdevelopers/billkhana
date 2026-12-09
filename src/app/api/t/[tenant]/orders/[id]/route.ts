import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";
import { getTenantSettings } from "@/lib/settings";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  try {
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const orders = await query<RowDataPacket[]>(
      `SELECT
         o.*,
         u.full_name AS cashier_name,
         c.name AS customer_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ? AND o.tenant_id = ?
       LIMIT 1`,
      [orderId, auth.tenant.id]
    );

    if (orders.length === 0) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const order = orders[0];
    const items = await query<RowDataPacket[]>(
      "SELECT id, product_id, product_name, unit_price, quantity, line_total FROM order_items WHERE order_id = ? ORDER BY id ASC",
      [orderId]
    );

    let customerBalance: number | null = null;
    if (order.customer_id) {
      const balRows = await query<RowDataPacket[]>(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'credit_sale' THEN amount WHEN type = 'payment' THEN -amount ELSE amount END), 0) AS balance
         FROM customer_ledger
         WHERE tenant_id = ? AND customer_id = ?`,
        [auth.tenant.id, order.customer_id]
      );
      customerBalance = Number(balRows[0]?.balance || 0);
    }

    const settings = await getTenantSettings(
      auth.tenant.id,
      auth.tenant.name,
      auth.tenant.logo_path || ""
    );

    return NextResponse.json({
      order,
      items,
      customerBalance,
      settings,
    });
  } catch (err) {
    console.error("Get order error:", err);
    return NextResponse.json(
      { error: "Failed to load order" },
      { status: 500 }
    );
  }
}
