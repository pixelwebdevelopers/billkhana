import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";
import { getTenantSettings } from "@/lib/settings";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  try {
    const [categories, products, customers, settings] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT id, name, sort_order
         FROM categories
         WHERE tenant_id = ? AND is_active = 1
         ORDER BY sort_order ASC, name ASC`,
        [auth.tenant.id]
      ),
      query<RowDataPacket[]>(
        `SELECT id, category_id, name, price, image_path, sort_order
         FROM products
         WHERE tenant_id = ? AND is_active = 1
         ORDER BY sort_order ASC, name ASC`,
        [auth.tenant.id]
      ),
      query<RowDataPacket[]>(
        `SELECT
           c.id, c.name, c.phone,
           COALESCE(SUM(CASE WHEN l.type = 'credit_sale' THEN l.amount WHEN l.type = 'payment' THEN -l.amount ELSE l.amount END), 0) AS balance
         FROM customers c
         LEFT JOIN customer_ledger l ON l.customer_id = c.id AND l.tenant_id = c.tenant_id
         WHERE c.tenant_id = ?
         GROUP BY c.id
         ORDER BY c.name ASC`,
        [auth.tenant.id]
      ),
      getTenantSettings(
        auth.tenant.id,
        auth.tenant.name,
        auth.tenant.logo_path || ""
      ),
    ]);

    return NextResponse.json({
      user: auth.user,
      tenant: {
        id: auth.tenant.id,
        slug: auth.tenant.slug,
        name: settings.restaurant_name || auth.tenant.name,
        logo_path: settings.restaurant_logo || auth.tenant.logo_path,
        subscription_status: auth.tenant.subscription_status,
      },
      categories,
      products,
      customers,
      settings,
    });
  } catch (err) {
    console.error("POS init error:", err);
    return NextResponse.json(
      { error: "Failed to load POS data" },
      { status: 500 }
    );
  }
}
