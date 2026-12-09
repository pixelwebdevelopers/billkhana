import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { query } from "@/lib/db";
import { getTenantBySlug } from "@/lib/tenant";
import {
  TENANT_SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  signTenantSessionToken,
} from "@/lib/auth";
import {
  checkLoginRateLimit,
  recordFailedLogin,
  clearLoginRateLimit,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  try {
    const { tenant: slug } = await context.params;
    const tenant = await getTenantBySlug(slug);
    if (!tenant) {
      return NextResponse.json(
        { error: "Restaurant not found" },
        { status: 404 }
      );
    }

    if (tenant.subscription_status !== "active") {
      return NextResponse.json(
        {
          error:
            "This restaurant's subscription is currently inactive. Please contact BillKhana support.",
          code: "SUBSCRIPTION_INACTIVE",
        },
        { status: 403 }
      );
    }

    const ip = request.headers.get("x-forwarded-for") || "local";
    const rateKey = `tenant:${tenant.id}:${ip}`;
    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Try again in ${limit.retryAfterSec}s.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    const rows = await query<RowDataPacket[]>(
      `SELECT id, username, password_hash, full_name, role, is_active
       FROM users
       WHERE tenant_id = ? AND username = ?
       LIMIT 1`,
      [tenant.id, username]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, String(user.password_hash));
    if (!valid) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    clearLoginRateLimit(rateKey);

    const token = await signTenantSessionToken({
      userId: Number(user.id),
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      username: String(user.username),
      fullName: String(user.full_name),
      role: user.role === "admin" ? "admin" : "cashier",
    });

    const response = NextResponse.json({
      user: {
        id: Number(user.id),
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        username: String(user.username),
        fullName: String(user.full_name),
        role: user.role === "admin" ? "admin" : "cashier",
      },
    });

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(TENANT_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("Tenant login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
