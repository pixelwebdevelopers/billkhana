import { NextRequest, NextResponse } from "next/server";
import { execute } from "@/lib/db";
import { requireTenantApiAdmin } from "@/lib/auth";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string; id: string }> }
) {
  const { tenant: slug, id } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  const expenseId = Number(id);
  if (!Number.isInteger(expenseId) || expenseId <= 0) {
    return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
  }

  const res = await execute(
    "DELETE FROM expenses WHERE id = ? AND tenant_id = ?",
    [expenseId, auth.tenant.id]
  );
  if (res.affectedRows === 0) {
    return NextResponse.json({ error: "Expense not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
