import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { execute } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

const updateSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  role: z.enum(["admin", "cashier"]).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const params: any[] = [];

  if (d.full_name !== undefined) {
    updates.push("full_name = ?");
    params.push(d.full_name);
  }
  if (d.role !== undefined) {
    updates.push("role = ?");
    params.push(d.role);
  }
  if (d.is_active !== undefined) {
    updates.push("is_active = ?");
    params.push(d.is_active ? 1 : 0);
  }
  if (d.password !== undefined) {
    updates.push("password_hash = ?");
    params.push(await bcrypt.hash(d.password, 10));
  }

  if (updates.length > 0) {
    params.push(userId, auth.tenant.id);
    await execute(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ? AND tenant_id = ?`,
      params
    );
  }

  return NextResponse.json({ ok: true });
}
