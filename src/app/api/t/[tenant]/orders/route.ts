import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";
import { createTenantOrder } from "@/lib/orders";
import { getDayRangeUtc } from "@/lib/timezone";

const createOrderSchema = z.object({
  client_order_id: z.string().max(64).optional(),
  order_type: z.enum(["dine_in", "takeaway"]),
  table_no: z.string().max(32).nullable().optional(),
  customer_id: z.number().int().positive().nullable().optional(),
  discount: z.number().min(0).optional().default(0),
  payment_type: z.enum(["cash", "credit"]),
  amount_paid: z.number().min(0).optional().default(0),
  notes: z.string().max(500).nullable().optional(),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().positive().max(999),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  try {
    const sp = request.nextUrl.searchParams;
    const date = sp.get("date");
    const status = sp.get("status");
    const search = sp.get("q")?.trim();
    const limit = Math.min(200, Math.max(10, Number(sp.get("limit") || 50)));

    const where: string[] = ["o.tenant_id = ?"];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = [auth.tenant.id];

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const [startUtc, endUtc] = getDayRangeUtc(date);
      where.push("o.created_at >= ? AND o.created_at < ?");
      params.push(startUtc, endUtc);
    }

    if (status === "completed" || status === "cancelled") {
      where.push("o.status = ?");
      params.push(status);
    }

    if (search) {
      where.push(
        "(o.order_number LIKE ? OR c.name LIKE ? OR o.table_no LIKE ?)"
      );
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    params.push(limit);

    const orders = await query<RowDataPacket[]>(
      `SELECT
         o.id, o.order_number, o.order_type, o.table_no,
         o.subtotal, o.discount, o.tax_amount, o.total,
         o.payment_type, o.amount_paid, o.status,
         o.synced_from_offline, o.created_at,
         u.full_name AS cashier_name,
         c.name AS customer_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE ${where.join(" AND ")}
       ORDER BY o.created_at DESC
       LIMIT ?`,
      params
    );

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("List orders error:", err);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const res = await createTenantOrder({
      tenantId: auth.tenant.id,
      userId: auth.user.userId,
      ...parsed.data,
    });

    return NextResponse.json(
      {
        orderId: res.orderId,
        orderNumber: res.orderNumber,
        duplicate: res.duplicate,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to place order",
      },
      { status: 400 }
    );
  }
}
