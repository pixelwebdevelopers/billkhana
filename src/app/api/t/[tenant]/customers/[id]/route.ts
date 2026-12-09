import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  const customerId = Number(id);
  if (!Number.isInteger(customerId) || customerId <= 0) {
    return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
  }

  const rows = await query<RowDataPacket[]>(
    "SELECT id, name, phone, notes, created_at FROM customers WHERE id = ? AND tenant_id = ? LIMIT 1",
    [customerId, auth.tenant.id]
  );
  if (rows.length === 0) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const ledger = await query<RowDataPacket[]>(
    `SELECT l.*, u.full_name AS created_by_name, o.order_number
     FROM customer_ledger l
     LEFT JOIN users u ON u.id = l.created_by
     LEFT JOIN orders o ON o.id = l.order_id
     WHERE l.customer_id = ? AND l.tenant_id = ?
     ORDER BY l.created_at DESC, l.id DESC`,
    [customerId, auth.tenant.id]
  );

  const balance = ledger.reduce((acc, row) => {
    const amt = Number(row.amount || 0);
    if (row.type === "credit_sale") return acc + amt;
    if (row.type === "payment") return acc - amt;
    return acc + amt;
  }, 0);

  return NextResponse.json({ customer: rows[0], ledger, balance });
}
