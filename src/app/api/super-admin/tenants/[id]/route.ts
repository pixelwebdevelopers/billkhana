import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "@/lib/db";
import { requireSuperAdminApi } from "@/lib/auth";
import { isReservedSlug, normalizeSlug } from "@/lib/tenant";

const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  slug: z.string().trim().min(2).max(64).optional(),
  subscription_status: z.enum(["active", "inactive"]).optional(),
  plan_name: z.string().trim().min(1).max(64).optional(),
  owner_name: z.string().trim().max(120).optional(),
  owner_email: z.string().trim().max(150).optional(),
  owner_phone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  reset_admin_password: z.string().min(6).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const tenantId = Number(id);
    if (!Number.isInteger(tenantId) || tenantId <= 0) {
      return NextResponse.json({ error: "Invalid tenant ID" }, { status: 400 });
    }

    const existingRows = await query<RowDataPacket[]>(
      "SELECT id, slug FROM tenants WHERE id = ? LIMIT 1",
      [tenantId]
    );
    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updates: string[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = [];

    if (data.name !== undefined) {
      updates.push("name = ?");
      params.push(data.name);
    }

    if (data.slug !== undefined) {
      const slug = normalizeSlug(data.slug);
      if (slug.length < 2 || isReservedSlug(slug)) {
        return NextResponse.json(
          { error: "Invalid or reserved URL slug" },
          { status: 400 }
        );
      }
      const conflict = await query<RowDataPacket[]>(
        "SELECT id FROM tenants WHERE slug = ? AND id <> ? LIMIT 1",
        [slug, tenantId]
      );
      if (conflict.length > 0) {
        return NextResponse.json(
          { error: `Slug "${slug}" is already taken` },
          { status: 409 }
        );
      }
      updates.push("slug = ?");
      params.push(slug);
    }

    if (data.subscription_status !== undefined) {
      updates.push("subscription_status = ?");
      params.push(data.subscription_status);
    }
    if (data.plan_name !== undefined) {
      updates.push("plan_name = ?");
      params.push(data.plan_name);
    }
    if (data.owner_name !== undefined) {
      updates.push("owner_name = ?");
      params.push(data.owner_name);
    }
    if (data.owner_email !== undefined) {
      updates.push("owner_email = ?");
      params.push(data.owner_email);
    }
    if (data.owner_phone !== undefined) {
      updates.push("owner_phone = ?");
      params.push(data.owner_phone);
    }
    if (data.notes !== undefined) {
      updates.push("notes = ?");
      params.push(data.notes);
    }

    if (updates.length > 0) {
      params.push(tenantId);
      await execute(
        `UPDATE tenants SET ${updates.join(", ")} WHERE id = ?`,
        params
      );
    }

    if (data.reset_admin_password) {
      const hash = await bcrypt.hash(data.reset_admin_password, 10);
      await execute(
        `UPDATE users SET password_hash = ? WHERE tenant_id = ? AND role = 'admin' ORDER BY id ASC LIMIT 1`,
        [hash, tenantId]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Update tenant error:", err);
    return NextResponse.json(
      { error: "Failed to update tenant" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const tenantId = Number(id);
    if (!Number.isInteger(tenantId) || tenantId <= 0) {
      return NextResponse.json({ error: "Invalid tenant ID" }, { status: 400 });
    }

    const res = await execute("DELETE FROM tenants WHERE id = ?", [tenantId]);
    if (res.affectedRows === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete tenant error:", err);
    return NextResponse.json(
      { error: "Failed to delete tenant" },
      { status: 500 }
    );
  }
}
