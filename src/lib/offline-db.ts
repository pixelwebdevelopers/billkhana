"use client";

import Dexie, { type Table } from "dexie";
import type { AppSettings } from "./settings";

export interface LocalCategory {
  id: number;
  tenant_slug: string;
  name: string;
  sort_order: number;
}

export interface LocalProduct {
  id: number;
  tenant_slug: string;
  category_id: number | null;
  name: string;
  price: number;
  image_path: string | null;
  sort_order?: number;
}

export interface LocalCustomer {
  id: number;
  tenant_slug: string;
  name: string;
  phone: string;
  balance?: number;
}

export interface LocalTenantMeta {
  tenant_slug: string;
  tenant: {
    id: number;
    slug: string;
    name: string;
    logo_path: string | null;
  };
  settings: AppSettings;
  user: {
    userId: number;
    username: string;
    fullName: string;
    role: "admin" | "cashier";
  };
  updated_at: number;
}

export interface OfflineOrderPayload {
  client_order_id: string;
  tenant_slug: string;
  offline_order_number: string;
  order_type: "dine_in" | "takeaway";
  table_no: string | null;
  customer_id: number | null;
  customer_name: string | null;
  discount: number;
  payment_type: "cash" | "credit";
  amount_paid: number;
  notes: string | null;
  offline_created_at: string;
  items: Array<{
    product_id: number;
    product_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
  subtotal: number;
  tax_amount: number;
  total: number;
  cashier_name: string;
}

export interface PendingOrderRecord extends OfflineOrderPayload {
  status: "pending" | "syncing" | "failed";
  retry_count: number;
  next_retry_at: number;
  last_error: string | null;
}

class BillKhanaOfflineDB extends Dexie {
  categories!: Table<LocalCategory, [string, number]>;
  products!: Table<LocalProduct, [string, number]>;
  customers!: Table<LocalCustomer, [string, number]>;
  tenant_meta!: Table<LocalTenantMeta, string>;
  pending_orders!: Table<PendingOrderRecord, string>;
  offline_receipts!: Table<OfflineOrderPayload, string>;

  constructor() {
    super("billkhana_dexie_db");
    this.version(1).stores({
      categories: "[tenant_slug+id], tenant_slug, sort_order",
      products: "[tenant_slug+id], tenant_slug, category_id, sort_order",
      customers: "[tenant_slug+id], tenant_slug",
      tenant_meta: "tenant_slug",
      pending_orders:
        "client_order_id, tenant_slug, status, next_retry_at, offline_created_at",
      offline_receipts: "client_order_id, tenant_slug, offline_created_at",
    });
  }
}

let dbInstance: BillKhanaOfflineDB | null = null;

export function getOfflineDb(): BillKhanaOfflineDB {
  if (!dbInstance) {
    dbInstance = new BillKhanaOfflineDB();
  }
  return dbInstance;
}

export async function savePosCache(
  tenantSlug: string,
  data: {
    tenant: LocalTenantMeta["tenant"];
    settings: AppSettings;
    user: LocalTenantMeta["user"];
    categories: Array<{ id: number; name: string; sort_order: number }>;
    products: Array<{
      id: number;
      category_id: number | null;
      name: string;
      price: number;
      image_path: string | null;
      sort_order?: number;
    }>;
    customers: Array<{ id: number; name: string; phone: string; balance?: number }>;
  }
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = getOfflineDb();
    await db.transaction(
      "rw",
      [db.categories, db.products, db.customers, db.tenant_meta],
      async () => {
        await db.categories.where("tenant_slug").equals(tenantSlug).delete();
        await db.products.where("tenant_slug").equals(tenantSlug).delete();
        await db.customers.where("tenant_slug").equals(tenantSlug).delete();

        if (data.categories?.length) {
          await db.categories.bulkPut(
            data.categories.map((c) => ({ ...c, tenant_slug: tenantSlug }))
          );
        }
        if (data.products?.length) {
          await db.products.bulkPut(
            data.products.map((p) => ({ ...p, tenant_slug: tenantSlug }))
          );
        }
        if (data.customers?.length) {
          await db.customers.bulkPut(
            data.customers.map((c) => ({ ...c, tenant_slug: tenantSlug }))
          );
        }
        await db.tenant_meta.put({
          tenant_slug: tenantSlug,
          tenant: data.tenant,
          settings: data.settings,
          user: data.user,
          updated_at: Date.now(),
        });
      }
    );
  } catch (err) {
    console.warn("Dexie savePosCache failed:", err);
  }
}

export async function getPosCache(tenantSlug: string): Promise<{
  tenant: LocalTenantMeta["tenant"];
  settings: AppSettings;
  user: LocalTenantMeta["user"];
  categories: LocalCategory[];
  products: LocalProduct[];
  customers: LocalCustomer[];
} | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = getOfflineDb();
    const meta = await db.tenant_meta.get(tenantSlug);
    if (!meta) return null;

    const [categories, products, customers] = await Promise.all([
      db.categories.where("tenant_slug").equals(tenantSlug).sortBy("sort_order"),
      db.products.where("tenant_slug").equals(tenantSlug).sortBy("sort_order"),
      db.customers.where("tenant_slug").equals(tenantSlug).toArray(),
    ]);

    return {
      tenant: meta.tenant,
      settings: meta.settings,
      user: meta.user,
      categories,
      products,
      customers,
    };
  } catch {
    return null;
  }
}

export async function queueOfflineOrder(
  order: OfflineOrderPayload
): Promise<void> {
  const db = getOfflineDb();
  await db.transaction("rw", [db.pending_orders, db.offline_receipts], async () => {
    await db.pending_orders.put({
      ...order,
      status: "pending",
      retry_count: 0,
      next_retry_at: 0,
      last_error: null,
    });
    await db.offline_receipts.put(order);
  });
}

export async function getPendingOrders(
  tenantSlug: string
): Promise<PendingOrderRecord[]> {
  if (typeof window === "undefined") return [];
  try {
    const db = getOfflineDb();
    return await db.pending_orders
      .where("tenant_slug")
      .equals(tenantSlug)
      .sortBy("offline_created_at");
  } catch {
    return [];
  }
}

export async function getDuePendingOrders(
  tenantSlug: string,
  ignoreBackoff = false
): Promise<PendingOrderRecord[]> {
  const all = await getPendingOrders(tenantSlug);
  if (ignoreBackoff) return all;
  const now = Date.now();
  return all.filter((o) => o.next_retry_at <= now);
}

export async function markOrderRetryFailed(
  clientOrderId: string,
  errorMessage: string
): Promise<void> {
  const db = getOfflineDb();
  const existing = await db.pending_orders.get(clientOrderId);
  if (!existing) return;
  const nextRetryCount = existing.retry_count + 1;
  const backoffMs = Math.min(300_000, 5_000 * Math.pow(2, nextRetryCount - 1));
  await db.pending_orders.update(clientOrderId, {
    status: "failed",
    retry_count: nextRetryCount,
    next_retry_at: Date.now() + backoffMs,
    last_error: errorMessage,
  });
}

export async function removePendingOrder(
  clientOrderId: string
): Promise<void> {
  const db = getOfflineDb();
  await db.pending_orders.delete(clientOrderId);
}

export async function getOfflineReceipt(
  clientOrderId: string
): Promise<OfflineOrderPayload | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = getOfflineDb();
    return (await db.offline_receipts.get(clientOrderId)) ?? null;
  } catch {
    return null;
  }
}
