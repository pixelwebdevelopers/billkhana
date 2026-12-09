import { NextRequest, NextResponse } from "next/server";
import { getTenantBySlug } from "@/lib/tenant";
import { getTenantSettings } from "@/lib/settings";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const settings = await getTenantSettings(
    tenant.id,
    tenant.name,
    tenant.logo_path || ""
  );

  return NextResponse.json({
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      name: settings.restaurant_name || tenant.name,
      logo_path: settings.restaurant_logo || tenant.logo_path,
      subscription_status: tenant.subscription_status,
    },
  });
}
