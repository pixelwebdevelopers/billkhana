import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantApiAuth } from "@/lib/auth";
import { createTenantOrder } from "@/lib/orders";

const syncOrderSchema = z.object({
  client_order_id: z.string().min(4).max(64),
  order_type: z.enum(["dine_in", "takeaway"]),
  table_no: z.string().max(32).nullable().optional(),
  customer_id: z.number().int().positive().nullable().optional(),
  discount: z.number().min(0).optional().default(0),
  payment_type: z.enum(["cash", "credit"]),
  amount_paid: z.number().min(0).optional().default(0),
  notes: z.string().max(500).nullable().optional(),
  offline_created_at: z.string().optional(),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        quantity: z.number().int().positive().max(999),
      })
    )
    .min(1),
});

const syncBatchSchema = z.object({
  orders: z.array(syncOrderSchema).min(1).max(100),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = syncBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sync payload" },
        { status: 400 }
      );
    }

    const results: Array<{
      client_order_id: string;
      status: "synced" | "duplicate" | "failed";
      order_id?: number;
      order_number?: string;
      error?: string;
    }> = [];

    for (const o of parsed.data.orders) {
      try {
        const res = await createTenantOrder({
          tenantId: auth.tenant.id,
          userId: auth.user.userId,
          client_order_id: o.client_order_id,
          order_type: o.order_type,
          table_no: o.table_no,
          customer_id: o.customer_id,
          discount: o.discount,
          payment_type: o.payment_type,
          amount_paid: o.amount_paid,
          notes: o.notes,
          items: o.items,
          synced_from_offline: true,
          offline_created_at: o.offline_created_at,
        });
        results.push({
          client_order_id: o.client_order_id,
          status: res.duplicate ? "duplicate" : "synced",
          order_id: res.orderId,
          order_number: res.orderNumber,
        });
      } catch (err) {
        results.push({
          client_order_id: o.client_order_id,
          status: "failed",
          error: err instanceof Error ? err.message : "Sync failed",
        });
      }
    }

    return NextResponse.json({ results });
  } catch (err) {
    console.error("POS sync error:", err);
    return NextResponse.json(
      { error: "Failed to sync offline orders" },
      { status: 500 }
    );
  }
}
