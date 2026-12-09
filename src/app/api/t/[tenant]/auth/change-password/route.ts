import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireTenantApiAuth } from "@/lib/auth";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant } = await context.params;
  const auth = await requireTenantApiAuth(tenant);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const rows = await query<RowDataPacket[]>(
      "SELECT password_hash FROM users WHERE id = ? AND tenant_id = ? LIMIT 1",
      [auth.user.userId, auth.tenant.id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      String(rows[0].password_hash)
    );
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await execute(
      "UPDATE users SET password_hash = ? WHERE id = ? AND tenant_id = ?",
      [newHash, auth.user.userId, auth.tenant.id]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}
