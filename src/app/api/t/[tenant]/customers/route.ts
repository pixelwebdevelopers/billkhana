import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";

const createSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(150),
  phone: z.string().trim().max(40).optional().default(""),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  const q = request.nextUrl.searchParams.get("q")?.trim();
  const where = ["c.tenant_id = ?"];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const params: any[] = [auth.tenant.id];

  if (q) {
    where.push("(c.name LIKE ? OR c.phone LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }

  const customers = await query<RowDataPacket[]>(
    `SELECT
       c.id, c.name, c.phone, c.notes, c.created_at,
       COALESCE(SUM(CASE WHEN l.type = 'credit_sale' THEN l.amount ELSE 0 END), 0) AS total_credit,
       COALESCE(SUM(CASE WHEN l.type = 'payment' THEN l.amount ELSE 0 END), 0) AS total_paid,
       COALESCE(SUM(CASE WHEN l.type = 'credit_sale' THEN l.amount WHEN l.type = 'payment' THEN -l.amount ELSE l.amount END), 0) AS balance
     FROM customers c
     LEFT JOIN customer_ledger l ON l.customer_id = c.id AND l.tenant_id = c.tenant_id
     WHERE ${where.join(" AND ")}
     GROUP BY c.id
     ORDER BY balance DESC, c.name ASC`,
    params
  );

  return NextResponse.json({ customers });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const res = await execute(
    "INSERT INTO customers (tenant_id, name, phone, notes) VALUES (?, ?, ?, ?)",
    [auth.tenant.id, parsed.data.name, parsed.data.phone, parsed.data.notes || null]
  );

  return NextResponse.json({ id: res.insertId }, { status: 201 });
}
