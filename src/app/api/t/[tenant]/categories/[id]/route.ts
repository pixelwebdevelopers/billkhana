import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { execute } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  sort_order: z.number().int().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const catId = Number(id);
  if (!Number.isInteger(catId) || catId <= 0) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const updates: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const params: any[] = [];
  if (parsed.data.name !== undefined) {
    updates.push("name = ?");
    params.push(parsed.data.name);
  }
  if (parsed.data.sort_order !== undefined) {
    updates.push("sort_order = ?");
    params.push(parsed.data.sort_order);
  }
  if (parsed.data.is_active !== undefined) {
    updates.push("is_active = ?");
    params.push(parsed.data.is_active ? 1 : 0);
  }

  if (updates.length > 0) {
    params.push(catId, auth.tenant.id);
    await execute(
      `UPDATE categories SET ${updates.join(", ")} WHERE id = ? AND tenant_id = ?`,
      params
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const catId = Number(id);
  if (!Number.isInteger(catId) || catId <= 0) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  await execute("DELETE FROM categories WHERE id = ? AND tenant_id = ?", [
    catId,
    auth.tenant.id,
  ]);
  return NextResponse.json({ ok: true });
}
