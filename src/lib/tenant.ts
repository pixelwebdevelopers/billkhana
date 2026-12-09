import { RowDataPacket } from "mysql2/promise";
import { query } from "./db";

export interface TenantRecord {
  id: number;
  slug: string;
  name: string;
  subscription_status: "active" | "inactive";
  plan_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  logo_path: string | null;
  notes: string | null;
  created_at: string;
}

const RESERVED_SLUGS = new Set([
  "super-admin",
  "api",
  "_next",
  "images",
  "icons",
  "uploads",
  "manifest.webmanifest",
  "sw.js",
  "favicon.ico",
  "offline",
  "login",
  "admin",
  "pos",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}

export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function getTenantBySlug(
  slug: string
): Promise<TenantRecord | null> {
  if (!slug || isReservedSlug(slug)) return null;
  const rows = await query<RowDataPacket[]>(
    `SELECT id, slug, name, subscription_status, plan_name, owner_name, owner_email, owner_phone, logo_path, notes, created_at
     FROM tenants
     WHERE slug = ?
     LIMIT 1`,
    [slug.toLowerCase()]
  );
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    subscription_status:
      r.subscription_status === "inactive" ? "inactive" : "active",
    plan_name: String(r.plan_name || "standard"),
    owner_name: String(r.owner_name || ""),
    owner_email: String(r.owner_email || ""),
    owner_phone: String(r.owner_phone || ""),
    logo_path: r.logo_path ? String(r.logo_path) : null,
    notes: r.notes ? String(r.notes) : null,
    created_at: String(r.created_at),
  };
}
