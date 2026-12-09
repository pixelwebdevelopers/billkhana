import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "./env";

export const TENANT_SESSION_COOKIE = "bk_tenant_session";
export const SUPER_SESSION_COOKIE = "bk_super_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 hours

export type UserRole = "admin" | "cashier";

export interface TenantSessionPayload {
  kind: "tenant_user";
  userId: number;
  tenantId: number;
  tenantSlug: string;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface SuperAdminSessionPayload {
  kind: "super_admin";
  superAdminId: number;
  username: string;
  fullName: string;
}

export async function signTenantSessionToken(
  payload: Omit<TenantSessionPayload, "kind">
): Promise<string> {
  return new SignJWT({
    kind: "tenant_user",
    userId: payload.userId,
    tenantId: payload.tenantId,
    tenantSlug: payload.tenantSlug,
    username: payload.username,
    fullName: payload.fullName,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifyTenantSessionToken(
  token: string
): Promise<TenantSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      payload.kind !== "tenant_user" ||
      typeof payload.userId !== "number" ||
      typeof payload.tenantId !== "number" ||
      typeof payload.tenantSlug !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.fullName !== "string" ||
      (payload.role !== "admin" && payload.role !== "cashier")
    ) {
      return null;
    }
    return {
      kind: "tenant_user",
      userId: payload.userId,
      tenantId: payload.tenantId,
      tenantSlug: payload.tenantSlug,
      username: payload.username,
      fullName: payload.fullName,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function signSuperAdminToken(
  payload: Omit<SuperAdminSessionPayload, "kind">
): Promise<string> {
  return new SignJWT({
    kind: "super_admin",
    superAdminId: payload.superAdminId,
    username: payload.username,
    fullName: payload.fullName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifySuperAdminToken(
  token: string
): Promise<SuperAdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      payload.kind !== "super_admin" ||
      typeof payload.superAdminId !== "number" ||
      typeof payload.username !== "string" ||
      typeof payload.fullName !== "string"
    ) {
      return null;
    }
    return {
      kind: "super_admin",
      superAdminId: payload.superAdminId,
      username: payload.username,
      fullName: payload.fullName,
    };
  } catch {
    return null;
  }
}
