"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, Search, Loader2, WifiOff } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { getPendingOrders, type OfflineOrderPayload } from "@/lib/offline-db";

interface OrderRow {
  id: number;
  order_number: string;
  order_type: "dine_in" | "takeaway";
  table_no: string | null;
  total: number;
  payment_type: "cash" | "credit";
  status: "completed" | "cancelled";
  synced_from_offline: number;
  created_at: string;
  cashier_name: string | null;
  customer_name: string | null;
}

export default function TenantOrdersPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [pendingOffline, setPendingOffline] = useState<OfflineOrderPayload[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPendingOrders(slug).then(setPendingOffline).catch(() => {});
  }, [slug]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(
          `/api/t/${slug}/orders?q=${encodeURIComponent(search)}`
        );
        if (res.ok && active) {
          const text = await res.text();
          const data = text ? JSON.parse(text) : null;
          setOrders(data?.orders || []);
        }
      } catch {
        // Offline or network error — pending offline orders are still shown above
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, search]);

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="bg-white border-b border-stone-200 px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={`/${slug}/pos`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-4 w-4" />
            POS
          </Link>
          <h1 className="text-lg font-bold text-stone-900">Recent Orders</h1>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
        {pendingOffline.length > 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <WifiOff className="h-4 w-4" />
              Pending Offline Orders ({pendingOffline.length})
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {pendingOffline.map((o) => (
                <div
                  key={o.client_order_id}
                  className="rounded-xl bg-white p-3 border border-amber-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-stone-900">
                      {o.offline_order_number}
                    </div>
                    <div className="text-stone-500">
                      {formatMoney(o.total)} · {o.payment_type}
                    </div>
                  </div>
                  <Link
                    href={`/${slug}/receipt/offline-${o.client_order_id}`}
                    className="rounded-lg bg-amber-100 px-2.5 py-1.5 font-semibold text-amber-900"
                  >
                    Receipt
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="relative max-w-sm">
          <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill #, customer, or table..."
            className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Bill #</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold">
                        {o.order_number}
                        {o.synced_from_offline ? (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                            PWA
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize">
                        {o.order_type.replace("_", " ")}
                        {o.table_no ? ` (${o.table_no})` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {o.customer_name || "Walk-in"}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {formatMoney(o.total)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            o.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/${slug}/receipt/${o.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
