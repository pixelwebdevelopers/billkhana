import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { execute } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

const updateSchema = z.object({
  category_id: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(1).max(150).optional(),
  price: z.number().min(0).optional(),
  image_path: z.string().max(255).nullable().optional(),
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

  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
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

  if (d.category_id !== undefined) {
    updates.push("category_id = ?");
    params.push(d.category_id);
  }
  if (d.name !== undefined) {
    updates.push("name = ?");
    params.push(d.name);
  }
  if (d.price !== undefined) {
    updates.push("price = ?");
    params.push(d.price.toFixed(2));
  }
  if (d.image_path !== undefined) {
    updates.push("image_path = ?");
    params.push(d.image_path);
  }
  if (d.sort_order !== undefined) {
    updates.push("sort_order = ?");
    params.push(d.sort_order);
  }
  if (d.is_active !== undefined) {
    updates.push("is_active = ?");
    params.push(d.is_active ? 1 : 0);
  }

  if (updates.length > 0) {
    params.push(productId, auth.tenant.id);
    await execute(
      `UPDATE products SET ${updates.join(", ")} WHERE id = ? AND tenant_id = ?`,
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

  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  await execute("DELETE FROM products WHERE id = ? AND tenant_id = ?", [
    productId,
    auth.tenant.id,
  ]);
  return NextResponse.json({ ok: true });
}
