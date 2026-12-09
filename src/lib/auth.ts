import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getTenantBySlug, TenantRecord } from "./tenant";
import {
  SUPER_SESSION_COOKIE,
  TENANT_SESSION_COOKIE,
  SuperAdminSessionPayload,
  TenantSessionPayload,
  verifySuperAdminToken,
  verifyTenantSessionToken,
} from "./jwt";

export * from "./jwt";

export async function getTenantSessionUser(): Promise<TenantSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(TENANT_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyTenantSessionToken(token);
}

export async function getSuperAdminUser(): Promise<SuperAdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SUPER_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySuperAdminToken(token);
}

export async function requireSuperAdminApi(): Promise<
  | { admin: SuperAdminSessionPayload; error?: never }
  | { admin?: never; error: NextResponse }
> {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { admin };
}

export async function requireTenantApiAuth(tenantSlug: string): Promise<
  | { user: TenantSessionPayload; tenant: TenantRecord; error?: never }
  | { user?: never; tenant?: never; error: NextResponse }
> {
  const tenant = await getTenantBySlug(tenantSlug);
  if (!tenant) {
    return {
      error: NextResponse.json({ error: "Tenant not found" }, { status: 404 }),
    };
  }

  if (tenant.subscription_status !== "active") {
    return {
      error: NextResponse.json(
        {
          error:
            "Tenant subscription is inactive. Please contact BillKhana support.",
          code: "SUBSCRIPTION_INACTIVE",
        },
        { status: 403 }
      ),
    };
  }

  const user = await getTenantSessionUser();
  if (!user || user.tenantId !== tenant.id || user.tenantSlug !== tenant.slug) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { user, tenant };
}

export async function requireTenantApiAdmin(tenantSlug: string): Promise<
  | { user: TenantSessionPayload; tenant: TenantRecord; error?: never }
  | { user?: never; tenant?: never; error: NextResponse }
> {
  const auth = await requireTenantApiAuth(tenantSlug);
  if (auth.error) return auth;
  if (auth.user.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      ),
    };
  }
  return auth;
}
