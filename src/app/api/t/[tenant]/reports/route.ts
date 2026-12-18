import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";
import { getDayRangeUtc, getMonthRangeUtc, getTodayDateStr } from "@/lib/timezone";
import { getTenantSettings } from "@/lib/settings";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  try {
    const sp = request.nextUrl.searchParams;
    const mode = sp.get("mode") === "month" ? "month" : "day";
    const rawValue = sp.get("value") || "";
    const validDay = /^\d{4}-\d{2}-\d{2}$/.test(rawValue);
    const validMonth = /^\d{4}-\d{2}$/.test(rawValue);
    const value =
      mode === "month"
        ? validMonth
          ? rawValue
          : getTodayDateStr().slice(0, 7)
        : validDay
        ? rawValue
        : getTodayDateStr();

    const [startUtc, endUtc] =
      mode === "month" ? getMonthRangeUtc(value) : getDayRangeUtc(value);

    const [summaryRows, itemBreakdown, settings] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_orders,
           COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) AS total_revenue,
           COALESCE(SUM(CASE WHEN status = 'completed' THEN discount ELSE 0 END), 0) AS total_discount,
           COALESCE(SUM(CASE WHEN status = 'completed' THEN tax_amount ELSE 0 END), 0) AS total_tax,
           COALESCE(SUM(CASE WHEN status = 'completed' AND payment_type = 'cash' THEN total WHEN status = 'completed' AND payment_type = 'credit' THEN LEAST(total, amount_paid) ELSE 0 END), 0) AS cash_revenue,
           COALESCE(SUM(CASE WHEN status = 'completed' AND payment_type = 'credit' THEN GREATEST(0, total - amount_paid) ELSE 0 END), 0) AS credit_revenue,
           SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
         FROM orders
         WHERE tenant_id = ? AND created_at >= ? AND created_at < ?`,
        [auth.tenant.id, startUtc, endUtc]
      ),
      query<RowDataPacket[]>(
        `SELECT
           oi.product_name,
           SUM(oi.quantity) AS quantity,
           SUM(oi.line_total) AS revenue
         FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         WHERE o.tenant_id = ? AND o.status = 'completed'
           AND o.created_at >= ? AND o.created_at < ?
         GROUP BY oi.product_name
         ORDER BY revenue DESC`,
        [auth.tenant.id, startUtc, endUtc]
      ),
      getTenantSettings(
        auth.tenant.id,
        auth.tenant.name,
        auth.tenant.logo_path || ""
      ),
    ]);

    return NextResponse.json({
      summary: summaryRows[0] || {},
      items: itemBreakdown,
      currencySymbol: settings.currency_symbol,
    });
  } catch (err) {
    console.error("Reports error:", err);
    return NextResponse.json(
      { error: "Failed to load reports" },
      { status: 500 }
    );
  }
}
