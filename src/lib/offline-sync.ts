"use client";

import {
  getOfflineDb,
  getDuePendingOrders,
  markOrderRetryFailed,
  removePendingOrder,
  type SyncQueueItem,
} from "./offline-db";

const inFlightTenants = new Set<string>();
const prewarmedSlugs = new Set<string>();

export async function safeJson<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * Fetches key tenant route HTMLs and all referenced /_next/static/ JS/CSS chunks
 * while online so the Service Worker caches the full app shell for offline use.
 */
export async function prewarmRoutesForOffline(
  slug: string,
  force = false
): Promise<void> {
  if (typeof window === "undefined" || !navigator.onLine || !slug) return;
  if (!force && prewarmedSlugs.has(slug)) return;
  prewarmedSlugs.add(slug);

  const routes = [
    `/${slug}/pos`,
    `/${slug}/login`,
    `/${slug}/orders`,
    `/${slug}/admin`,
    `/${slug}/admin/products`,
    `/${slug}/admin/orders`,
    `/${slug}/admin/reports`,
    `/${slug}/admin/customers`,
    `/${slug}/admin/expenses`,
  ];

  const assetUrls = new Set<string>();

  await Promise.all(
    routes.map(async (route) => {
      try {
        const res = await fetchWithTimeout(
          route,
          { credentials: "include" },
          10000
        );
        if (!res.ok) return;
        const html = await res.text();
        const matches = html.match(/\/_next\/static\/[^"'\s<>\\)]+/g);
        if (matches) {
          for (const m of matches) {
            assetUrls.add(m);
          }
        }
      } catch {
        // Ignore individual route fetch failures
      }
    })
  );

  const assets = Array.from(assetUrls);
  const batchSize = 6;
  for (let i = 0; i < assets.length; i += batchSize) {
    const batch = assets.slice(i, i + batchSize);
    await Promise.all(
      batch.map((url) =>
        fetchWithTimeout(url, { credentials: "same-origin" }, 10000).catch(
          () => null
        )
      )
    );
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(id);
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function dataUrlToFile(dataUrl: string, filename = "upload.webp"): File {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/webp";
  const bin = atob(base64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

export async function compressImageFile(
  file: File,
  maxDim = 800,
  quality = 0.84
): Promise<File> {
  if (typeof window === "undefined") return file;
  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = imgUrl;
      });
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );
      if (!blob) return file;
      return new File([blob], "image.webp", { type: "image/webp" });
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    return file;
  }
}

async function markQueueItemFailed(item: SyncQueueItem, errorMsg: string) {
  if (!item.id) return;
  const db = getOfflineDb();
  const nextCount = item.retry_count + 1;
  const backoff = Math.min(300_000, 5_000 * Math.pow(2, nextCount - 1));
  await db.sync_queue.update(item.id, {
    status: "failed",
    retry_count: nextCount,
    next_retry_at: Date.now() + backoff,
    last_error: errorMsg,
  });
}

export async function syncAllPending(
  tenantSlug: string,
  ignoreBackoff = false
): Promise<{ syncedCount: number; failedCount: number }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { syncedCount: 0, failedCount: 0 };
  }
  if (inFlightTenants.has(tenantSlug)) {
    return { syncedCount: 0, failedCount: 0 };
  }

  inFlightTenants.add(tenantSlug);
  let syncedCount = 0;
  let failedCount = 0;

  try {
    const db = getOfflineDb();
    const now = Date.now();
    const allQueue = await db.sync_queue
      .where("tenant_slug")
      .equals(tenantSlug)
      .sortBy("created_at");

    const dueQueue = ignoreBackoff
      ? allQueue
      : allQueue.filter((item) => item.next_retry_at <= now);

    // Track local negative IDs -> real server IDs within this sync pass
    const catIdMap = new Map<number, number>();
    const prodIdMap = new Map<number, number>();
    const custIdMap = new Map<number, number>();

    const entityOrder: Array<SyncQueueItem["entity"]> = [
      "category",
      "product",
      "customer",
      "expense",
    ];

    for (const entity of entityOrder) {
      const items = dueQueue.filter((q) => q.entity === entity);
      for (const item of items) {
        try {
          if (entity === "category") {
            if (item.action === "create") {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/categories`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(item.payload),
                }
              );
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              const data = await res.json();
              catIdMap.set(item.local_id, Number(data.id));
            } else if (item.action === "delete" && item.local_id > 0) {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/categories/${item.local_id}`,
                { method: "DELETE" }
              );
              if (!res.ok && res.status !== 404) {
                throw new Error(`HTTP ${res.status}`);
              }
            }
          } else if (entity === "product") {
            let imagePath = item.payload.image_path ?? null;
            if (item.local_image_data_url) {
              const upRes = await fetchWithTimeout(
                `/api/t/${tenantSlug}/uploads`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ dataUrl: item.local_image_data_url }),
                },
                30000
              );
              if (!upRes.ok) {
                throw new Error(`Image upload failed (${upRes.status})`);
              }
              const upData = await upRes.json();
              imagePath = upData.path;
            }

            const rawCatId = item.payload.category_id;
            const resolvedCatId =
              typeof rawCatId === "number" && rawCatId < 0
                ? catIdMap.get(rawCatId) ?? null
                : rawCatId ?? null;

            if (item.action === "create") {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/products`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...item.payload,
                    category_id: resolvedCatId,
                    image_path: imagePath,
                  }),
                }
              );
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              const data = await res.json();
              prodIdMap.set(item.local_id, Number(data.id));
            } else if (item.action === "update" && item.local_id > 0) {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/products/${item.local_id}`,
                {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...item.payload,
                    category_id: resolvedCatId,
                    image_path: imagePath,
                  }),
                }
              );
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
            } else if (item.action === "delete" && item.local_id > 0) {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/products/${item.local_id}`,
                { method: "DELETE" }
              );
              if (!res.ok && res.status !== 404) {
                throw new Error(`HTTP ${res.status}`);
              }
            }
          } else if (entity === "customer") {
            if (item.action === "create") {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/customers`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(item.payload),
                }
              );
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              const data = await res.json();
              custIdMap.set(item.local_id, Number(data.id));
            }
          } else if (entity === "expense") {
            if (item.action === "create") {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/expenses`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(item.payload),
                }
              );
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
            } else if (item.action === "delete" && item.local_id > 0) {
              const res = await fetchWithTimeout(
                `/api/t/${tenantSlug}/expenses/${item.local_id}`,
                { method: "DELETE" }
              );
              if (!res.ok && res.status !== 404) {
                throw new Error(`HTTP ${res.status}`);
              }
            }
          }

          if (item.id) {
            await db.sync_queue.delete(item.id);
          }
          syncedCount += 1;
        } catch (err) {
          failedCount += 1;
          await markQueueItemFailed(
            item,
            err instanceof Error ? err.message : "Sync error"
          );
        }
      }
    }

    // Remap any temp negative product_id / customer_id on pending_orders
    if (prodIdMap.size > 0 || custIdMap.size > 0) {
      const pendingOrders = await db.pending_orders
        .where("tenant_slug")
        .equals(tenantSlug)
        .toArray();
      for (const ord of pendingOrders) {
        let changed = false;
        let nextCustId = ord.customer_id;
        if (nextCustId && nextCustId < 0 && custIdMap.has(nextCustId)) {
          nextCustId = custIdMap.get(nextCustId)!;
          changed = true;
        }
        const nextItems = ord.items.map((it) => {
          if (it.product_id < 0 && prodIdMap.has(it.product_id)) {
            changed = true;
            return { ...it, product_id: prodIdMap.get(it.product_id)! };
          }
          return it;
        });
        if (changed) {
          await db.pending_orders.update(ord.client_order_id, {
            customer_id: nextCustId,
            items: nextItems,
          });
        }
      }
    }

    // Now sync pending orders (only those whose items all have positive server product_ids)
    const dueOrders = await getDuePendingOrders(tenantSlug, ignoreBackoff);
    const readyOrders = dueOrders.filter(
      (o) =>
        (!o.customer_id || o.customer_id > 0) &&
        o.items.every((i) => i.product_id > 0)
    );

    if (readyOrders.length > 0) {
      try {
        const res = await fetchWithTimeout(
          `/api/t/${tenantSlug}/pos/sync`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orders: readyOrders.map((o) => ({
                client_order_id: o.client_order_id,
                order_type: o.order_type,
                table_no: o.table_no,
                customer_id: o.customer_id,
                discount: o.discount,
                payment_type: o.payment_type,
                amount_paid: o.amount_paid,
                notes: o.notes,
                offline_created_at: o.offline_created_at,
                items: o.items.map((i) => ({
                  product_id: i.product_id,
                  quantity: i.quantity,
                })),
              })),
            }),
          },
          12000
        );

        if (!res.ok) {
          for (const o of readyOrders) {
            await markOrderRetryFailed(o.client_order_id, `HTTP ${res.status}`);
            failedCount += 1;
          }
        } else {
          const data = await res.json();
          for (const r of data.results || []) {
            if (r.status === "synced" || r.status === "duplicate") {
              await removePendingOrder(r.client_order_id);
              syncedCount += 1;
            } else {
              await markOrderRetryFailed(
                r.client_order_id,
                r.error || "Sync failed"
              );
              failedCount += 1;
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Network error";
        for (const o of readyOrders) {
          await markOrderRetryFailed(o.client_order_id, msg);
          failedCount += 1;
        }
      }
    }
  } finally {
    inFlightTenants.delete(tenantSlug);
  }

  return { syncedCount, failedCount };
}
