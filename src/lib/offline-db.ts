"use client";

import Dexie, { type Table } from "dexie";
import type { AppSettings } from "./settings";

export interface LocalCategory {
  id: number;
  tenant_slug: string;
  name: string;
  sort_order: number;
  is_active?: number;
}

export interface LocalProduct {
  id: number;
  tenant_slug: string;
  category_id: number | null;
  category_name?: string | null;
  name: string;
  price: number;
  image_path: string | null;
  is_active?: number;
  sort_order?: number;
}

export interface LocalCustomer {
  id: number;
  tenant_slug: string;
  name: string;
  phone: string;
  notes?: string | null;
  total_credit?: number;
  total_paid?: number;
  balance?: number;
}

export interface LocalExpense {
  id: number;
  tenant_slug: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  note: string | null;
  created_by_name?: string | null;
}

export interface LocalOfflineUser {
  tenant_slug: string;
  username: string;
  password_hash: string;
  userId: number;
  fullName: string;
  role: "admin" | "cashier";
  updated_at: number;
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

export interface SyncQueueItem {
  id?: number;
  tenant_slug: string;
  entity: "category" | "product" | "customer" | "expense";
  action: "create" | "update" | "delete";
  local_id: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any>;
  local_image_data_url?: string | null;
  status: "pending" | "failed";
  retry_count: number;
  next_retry_at: number;
  last_error: string | null;
  created_at: number;
}

export interface KvCacheEntry {
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any;
  updated_at: number;
}

class BillKhanaOfflineDB extends Dexie {
  categories!: Table<LocalCategory, [string, number]>;
  products!: Table<LocalProduct, [string, number]>;
  customers!: Table<LocalCustomer, [string, number]>;
  expenses!: Table<LocalExpense, [string, number]>;
  offline_users!: Table<LocalOfflineUser, [string, string]>;
  tenant_meta!: Table<LocalTenantMeta, string>;
  pending_orders!: Table<PendingOrderRecord, string>;
  offline_receipts!: Table<OfflineOrderPayload, string>;
  sync_queue!: Table<SyncQueueItem, number>;
  kv_cache!: Table<KvCacheEntry, string>;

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
    this.version(2).stores({
      categories: "[tenant_slug+id], tenant_slug, sort_order",
      products: "[tenant_slug+id], tenant_slug, category_id, sort_order",
      customers: "[tenant_slug+id], tenant_slug",
      expenses: "[tenant_slug+id], tenant_slug, expense_date",
      offline_users: "[tenant_slug+username], tenant_slug",
      tenant_meta: "tenant_slug",
      pending_orders:
        "client_order_id, tenant_slug, status, next_retry_at, offline_created_at",
      offline_receipts: "client_order_id, tenant_slug, offline_created_at",
      sync_queue:
        "++id, tenant_slug, entity, action, status, next_retry_at, created_at",
    });
    this.version(3).stores({
      categories: "[tenant_slug+id], tenant_slug, sort_order",
      products: "[tenant_slug+id], tenant_slug, category_id, sort_order",
      customers: "[tenant_slug+id], tenant_slug",
      expenses: "[tenant_slug+id], tenant_slug, expense_date",
      offline_users: "[tenant_slug+username], tenant_slug",
      tenant_meta: "tenant_slug",
      pending_orders:
        "client_order_id, tenant_slug, status, next_retry_at, offline_created_at",
      offline_receipts: "client_order_id, tenant_slug, offline_created_at",
      sync_queue:
        "++id, tenant_slug, entity, action, status, next_retry_at, created_at",
      kv_cache: "key",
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

export async function hashCredential(
  tenantSlug: string,
  username: string,
  password: string
): Promise<string> {
  const text = `${tenantSlug.toLowerCase()}:${username}:${password}`;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Pure-JS FNV-1a fallback for non-HTTPS LAN environments
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

export async function saveOfflineUserCredential(
  tenantSlug: string,
  username: string,
  password: string,
  user: { userId: number; fullName: string; role: "admin" | "cashier" }
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const password_hash = await hashCredential(tenantSlug, username, password);
    const db = getOfflineDb();
    await db.offline_users.put({
      tenant_slug: tenantSlug,
      username,
      password_hash,
      userId: user.userId,
      fullName: user.fullName,
      role: user.role,
      updated_at: Date.now(),
    });
  } catch {
    // ignore
  }
}

export async function hasOfflineUsers(tenantSlug: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const db = getOfflineDb();
    const cnt = await db.offline_users
      .where("tenant_slug")
      .equals(tenantSlug)
      .count();
    return cnt > 0;
  } catch {
    return false;
  }
}

export async function verifyOfflineUserCredential(
  tenantSlug: string,
  username: string,
  password: string
): Promise<LocalOfflineUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = getOfflineDb();
    const rec = await db.offline_users.get([tenantSlug, username]);
    if (!rec) return null;
    const hash = await hashCredential(tenantSlug, username, password);
    if (hash !== rec.password_hash) return null;
    return rec;
  } catch {
    return null;
  }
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
    customers: Array<{
      id: number;
      name: string;
      phone: string;
      balance?: number;
    }>;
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
  await db.transaction(
    "rw",
    [db.pending_orders, db.offline_receipts],
    async () => {
      await db.pending_orders.put({
        ...order,
        status: "pending",
        retry_count: 0,
        next_retry_at: 0,
        last_error: null,
      });
      await db.offline_receipts.put(order);
    }
  );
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
  const backoffMs = Math.min(
    300_000,
    5_000 * Math.pow(2, nextRetryCount - 1)
  );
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

export async function enqueueSyncMutation(
  item: Omit<
    SyncQueueItem,
    "id" | "status" | "retry_count" | "next_retry_at" | "last_error" | "created_at"
  >
): Promise<number> {
  const db = getOfflineDb();
  return db.sync_queue.add({
    ...item,
    status: "pending",
    retry_count: 0,
    next_retry_at: 0,
    last_error: null,
    created_at: Date.now(),
  });
}

export async function getPendingSyncCount(tenantSlug: string): Promise<number> {
  if (typeof window === "undefined") return 0;
  try {
    const db = getOfflineDb();
    const [ordersCount, queueCount] = await Promise.all([
      db.pending_orders.where("tenant_slug").equals(tenantSlug).count(),
      db.sync_queue.where("tenant_slug").equals(tenantSlug).count(),
    ]);
    return ordersCount + queueCount;
  } catch {
    return 0;
  }
}

export async function setKvCache<T>(key: string, value: T): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = getOfflineDb();
    await db.kv_cache.put({ key, value, updated_at: Date.now() });
  } catch {
    // ignore storage failures
  }
}

export async function getKvCache<T>(key: string): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = getOfflineDb();
    const row = await db.kv_cache.get(key);
    return row ? (row.value as T) : null;
  } catch {
    return null;
  }
}
