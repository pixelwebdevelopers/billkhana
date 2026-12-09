import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAdmin, requireTenantApiAuth } from "@/lib/auth";

const createSchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100),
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

  const categories = await query<RowDataPacket[]>(
    `SELECT id, name, sort_order, is_active
     FROM categories
     WHERE tenant_id = ?
     ORDER BY sort_order ASC, name ASC`,
    [auth.tenant.id]
  );

  return NextResponse.json({ categories });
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

    const res = await execute(
      "INSERT INTO categories (tenant_id, name, sort_order, is_active) VALUES (?, ?, ?, ?)",
      [
        auth.tenant.id,
        parsed.data.name,
        parsed.data.sort_order,
        parsed.data.is_active ? 1 : 0,
      ]
    );

    return NextResponse.json({ id: res.insertId }, { status: 201 });
  } catch (err) {
    console.error("Create category error:", err);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
