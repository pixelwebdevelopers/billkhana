import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { query } from "@/lib/db";
import {
  SUPER_SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  signSuperAdminToken,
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

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rateKey = `super:${ip}`;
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
      "SELECT id, username, password_hash, full_name, is_active FROM super_admins WHERE username = ? LIMIT 1",
      [username]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const admin = rows[0];
    const valid = await bcrypt.compare(password, String(admin.password_hash));
    if (!valid) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    clearLoginRateLimit(rateKey);

    const token = await signSuperAdminToken({
      superAdminId: Number(admin.id),
      username: String(admin.username),
      fullName: String(admin.full_name),
    });

    const response = NextResponse.json({
      user: {
        id: Number(admin.id),
        username: String(admin.username),
        fullName: String(admin.full_name),
      },
    });

    const isHttps =
      request.nextUrl.protocol === "https:" ||
      request.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(SUPER_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: SESSION_DURATION_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("Super admin login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
