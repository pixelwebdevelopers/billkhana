import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";
import { toCents, toDecimalString } from "@/lib/money";

const paymentSchema = z.object({
  amount: z.number().positive("Amount must be greater than 0"),
  note: z.string().trim().max(255).optional().default(""),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const customerId = Number(id);
  if (!Number.isInteger(customerId) || customerId <= 0) {
    return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
  }

  const rows = await query<RowDataPacket[]>(
    "SELECT id FROM customers WHERE id = ? AND tenant_id = ? LIMIT 1",
    [customerId, auth.tenant.id]
  );
  if (rows.length === 0) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const cents = toCents(parsed.data.amount);
  await execute(
    `INSERT INTO customer_ledger (tenant_id, customer_id, type, amount, note, created_by)
     VALUES (?, ?, 'payment', ?, ?, ?)`,
    [
      auth.tenant.id,
      customerId,
      toDecimalString(cents),
      parsed.data.note || "Payment received",
      auth.user.userId,
    ]
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
