import { NextRequest, NextResponse } from "next/server";
import {
  SUPER_SESSION_COOKIE,
  TENANT_SESSION_COOKIE,
  verifySuperAdminToken,
  verifyTenantSessionToken,
} from "./lib/jwt";

const PUBLIC_EXACT_PATHS = new Set([
  "/",
  "/manifest.webmanifest",
  "/sw.js",
  "/offline",
  "/super-admin/login",
]);

const PUBLIC_API_PREFIXES = [
  "/api/super-admin/auth/login",
  "/api/super-admin/auth/logout",
  "/api/images/",
  "/api/r2/",
  "/api/placeholder",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static & Next internals
  if (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/icons/")
  ) {
    return NextResponse.next();
  }

  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    if (pathname === "/super-admin/login") {
      const superToken = request.cookies.get(SUPER_SESSION_COOKIE)?.value;
      const superSession = superToken
        ? await verifySuperAdminToken(superToken)
        : null;
      if (superSession) {
        return NextResponse.redirect(new URL("/super-admin", request.url));
      }
    }
    return NextResponse.next();
  }

  if (PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  // Tenant public APIs: /api/t/[tenant]/auth/*, /api/t/[tenant]/public, /api/t/[tenant]/manifest, /api/t/[tenant]/icon
  if (pathname.startsWith("/api/t/")) {
    const parts = pathname.split("/"); // ["", "api", "t", "<slug>", ...]
    const sub = parts[4] || "";
    if (sub === "auth" || sub === "public" || sub === "manifest" || sub === "icon") {
      return NextResponse.next();
    }
    const token = request.cookies.get(TENANT_SESSION_COOKIE)?.value;
    const session = token ? await verifyTenantSessionToken(token) : null;
    const slug = parts[3] || "";
    if (!session || session.tenantSlug !== slug.toLowerCase()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Super Admin APIs
  if (pathname.startsWith("/api/super-admin/")) {
    const token = request.cookies.get(SUPER_SESSION_COOKIE)?.value;
    const session = token ? await verifySuperAdminToken(token) : null;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Super Admin Pages
  if (pathname.startsWith("/super-admin")) {
    const token = request.cookies.get(SUPER_SESSION_COOKIE)?.value;
    const session = token ? await verifySuperAdminToken(token) : null;
    if (!session) {
      return NextResponse.redirect(new URL("/super-admin/login", request.url));
    }
    return NextResponse.next();
  }

  // Tenant Pages: /[tenant]/...
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length >= 1) {
    const tenantSlug = segments[0].toLowerCase();
    const rest = segments.slice(1).join("/");
    const token = request.cookies.get(TENANT_SESSION_COOKIE)?.value;
    const session = token ? await verifyTenantSessionToken(token) : null;
    const isAuthedForTenant =
      session !== null && session.tenantSlug === tenantSlug;

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-billkhana-tenant", tenantSlug);

    if (rest === "login") {
      if (isAuthedForTenant) {
        const target =
          session.role === "admin"
            ? `/${tenantSlug}/admin`
            : `/${tenantSlug}/pos`;
        return NextResponse.redirect(new URL(target, request.url));
      }
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    if (!isAuthedForTenant) {
      const loginUrl = new URL(`/${tenantSlug}/login`, request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (rest.startsWith("admin") && session.role !== "admin") {
      return NextResponse.redirect(new URL(`/${tenantSlug}/pos`, request.url));
    }

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
