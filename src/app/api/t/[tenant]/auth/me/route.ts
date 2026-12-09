import { NextRequest, NextResponse } from "next/server";
import { requireTenantApiAuth } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant } = await context.params;
  const auth = await requireTenantApiAuth(tenant);
  if (auth.error) return auth.error;
  return NextResponse.json({ user: auth.user, tenant: auth.tenant });
}
