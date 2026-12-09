import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireSuperAdminApi } from "@/lib/auth";
import { isReservedSlug, normalizeSlug } from "@/lib/tenant";
import { seedTenantSampleCatalog, seedTenantSettings } from "@/lib/migrate";
import { getEnv } from "@/lib/env";

const createTenantSchema = z.object({
  name: z.string().trim().min(2, "Restaurant name is required").max(150),
  slug: z.string().trim().min(2, "URL slug is required").max(64),
  subscription_status: z.enum(["active", "inactive"]).default("active"),
  plan_name: z.string().trim().min(1).max(64).default("standard"),
  owner_name: z.string().trim().max(120).optional().default(""),
  owner_email: z.string().trim().max(150).optional().default(""),
  owner_phone: z.string().trim().max(40).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  admin_username: z.string().trim().min(2, "Admin username is required").max(64),
  admin_password: z.string().min(6, "Admin password must be at least 6 characters"),
  seed_sample_menu: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;

  try {
    const tenants = await query<RowDataPacket[]>(`
      SELECT
        t.id,
        t.slug,
        t.name,
        t.subscription_status,
        t.plan_name,
        t.owner_name,
        t.owner_email,
        t.owner_phone,
        t.logo_path,
        t.notes,
        t.created_at,
        t.updated_at,
        (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) AS user_count,
        (SELECT COUNT(*) FROM orders o WHERE o.tenant_id = t.id AND o.status = 'completed') AS order_count,
        (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.tenant_id = t.id AND o.status = 'completed') AS total_revenue
      FROM tenants t
      ORDER BY t.created_at DESC
    `);

    const totalTenants = tenants.length;
    const activeTenants = tenants.filter(
      (t) => t.subscription_status === "active"
    ).length;
    const inactiveTenants = totalTenants - activeTenants;
    const totalPlatformOrders = tenants.reduce(
      (acc, t) => acc + Number(t.order_count || 0),
      0
    );

    return NextResponse.json({
      tenants,
      stats: {
        totalTenants,
        activeTenants,
        inactiveTenants,
        totalPlatformOrders,
      },
    });
  } catch (err) {
    console.error("Super admin list tenants error:", err);
    return NextResponse.json(
      { error: "Failed to load tenants" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const slug = normalizeSlug(data.slug);

    if (slug.length < 2) {
      return NextResponse.json(
        { error: "URL slug must contain at least 2 alphanumeric characters" },
        { status: 400 }
      );
    }

    if (isReservedSlug(slug)) {
      return NextResponse.json(
        { error: `Slug "${slug}" is reserved by the platform` },
        { status: 400 }
      );
    }

    const existing = await query<RowDataPacket[]>(
      "SELECT id FROM tenants WHERE slug = ? LIMIT 1",
      [slug]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: `A tenant with URL slug "${slug}" already exists` },
        { status: 409 }
      );
    }

    const adminHash = await bcrypt.hash(data.admin_password, 10);
    const env = getEnv();

    const tenantId = await withTransaction(async (conn) => {
      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO tenants
          (slug, name, subscription_status, plan_name, owner_name, owner_email, owner_phone, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slug,
          data.name,
          data.subscription_status,
          data.plan_name,
          data.owner_name,
          data.owner_email,
          data.owner_phone,
          data.notes || null,
        ]
      );
      const newTenantId = res.insertId;

      await conn.execute(
        `INSERT INTO users (tenant_id, username, password_hash, full_name, role, is_active)
         VALUES (?, ?, ?, ?, 'admin', 1)`,
        [
          newTenantId,
          data.admin_username,
          adminHash,
          data.owner_name || `${data.name} Admin`,
        ]
      );

      await seedTenantSettings(
        conn,
        newTenantId,
        data.name,
        env.CURRENCY_SYMBOL
      );

      if (data.seed_sample_menu) {
        await seedTenantSampleCatalog(conn, newTenantId);
      }

      return newTenantId;
    });

    return NextResponse.json(
      { id: tenantId, slug, message: "Tenant created successfully" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create tenant error:", err);
    return NextResponse.json(
      { error: "Failed to create tenant" },
      { status: 500 }
    );
  }
}
