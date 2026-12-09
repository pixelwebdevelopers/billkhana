import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

const createSchema = z.object({
  username: z.string().trim().min(2).max(64),
  full_name: z.string().trim().min(1).max(120),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["admin", "cashier"]).default("cashier"),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const users = await query<RowDataPacket[]>(
    `SELECT id, username, full_name, role, is_active, created_at
     FROM users
     WHERE tenant_id = ?
     ORDER BY created_at ASC`,
    [auth.tenant.id]
  );

  return NextResponse.json({ users });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const existing = await query<RowDataPacket[]>(
    "SELECT id FROM users WHERE tenant_id = ? AND username = ? LIMIT 1",
    [auth.tenant.id, parsed.data.username]
  );
  if (existing.length > 0) {
    return NextResponse.json(
      { error: "Username already exists for this restaurant" },
      { status: 409 }
    );
  }

  const hash = await bcrypt.hash(parsed.data.password, 10);
  const res = await execute(
    `INSERT INTO users (tenant_id, username, password_hash, full_name, role, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [
      auth.tenant.id,
      parsed.data.username,
      hash,
      parsed.data.full_name,
      parsed.data.role,
    ]
  );

  return NextResponse.json({ id: res.insertId }, { status: 201 });
}
