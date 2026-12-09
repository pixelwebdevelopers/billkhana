import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { execute } from "@/lib/db";
import { requireTenantApiAdmin, requireTenantApiAuth } from "@/lib/auth";
import { getTenantSettings, upsertTenantSetting } from "@/lib/settings";

const settingsSchema = z.object({
  restaurant_name: z.string().trim().min(1).max(150),
  restaurant_address: z.string().trim().max(255).optional().default(""),
  restaurant_phone: z.string().trim().max(40).optional().default(""),
  restaurant_logo: z.string().trim().max(255).optional().default(""),
  receipt_footer: z.string().trim().max(300).optional().default(""),
  receipt_paper_width: z.enum(["58", "76", "80", "A5", "A4"]).default("80"),
  receipt_print_mode: z.enum(["single", "per_item"]).default("single"),
  currency_symbol: z.string().trim().min(1).max(10).default("Rs."),
  tax_percent: z.string().trim().max(10).default("0"),
  auto_print: z.enum(["true", "false"]).default("true"),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAuth(slug);
  if (auth.error) return auth.error;

  const settings = await getTenantSettings(
    auth.tenant.id,
    auth.tenant.name,
    auth.tenant.logo_path || ""
  );
  return NextResponse.json({ settings });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    for (const [key, val] of Object.entries(d)) {
      await upsertTenantSetting(auth.tenant.id, key, String(val ?? ""));
    }

    // Keep tenants.name and tenants.logo_path in sync for login/super-admin display
    await execute(
      "UPDATE tenants SET name = ?, logo_path = ? WHERE id = ?",
      [d.restaurant_name, d.restaurant_logo || null, auth.tenant.id]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}
