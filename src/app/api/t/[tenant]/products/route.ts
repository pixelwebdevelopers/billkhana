import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAdmin, requireTenantApiAuth } from "@/lib/auth";

const createSchema = z.object({
  category_id: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(1, "Product name is required").max(150),
  price: z.number().min(0, "Price cannot be negative"),
  image_path: z.string().max(255).nullable().optional(),
  sort_order: z.number().int().optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  const products = await query<RowDataPacket[]>(
    `SELECT p.*, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.tenant_id = ?
     ORDER BY p.sort_order ASC, p.name ASC`,
    [auth.tenant.id]
  );

  return NextResponse.json({ products });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const res = await execute(
      `INSERT INTO products (tenant_id, category_id, name, price, image_path, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        auth.tenant.id,
        d.category_id ?? null,
        d.name,
        d.price.toFixed(2),
        d.image_path ?? null,
        d.is_active ? 1 : 0,
        d.sort_order,
      ]
    );

    return NextResponse.json({ id: res.insertId }, { status: 201 });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json(
      { error: "Failed to create product" },
      { status: 500 }
    );
  }
}
