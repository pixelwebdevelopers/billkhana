"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Printer, XCircle, Loader2, WifiOff } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatMoney } from "@/lib/money";
import { fetchWithTimeout, safeJson } from "@/lib/offline-sync";
import {
  mergeOfflineOrders,
  saveOrdersSnapshot,
  type OfflineAwareOrderRow,
} from "@/lib/offline-analytics";

type OrderRow = OfflineAwareOrderRow;

export default function TenantAdminOrdersPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }
      const res = await fetchWithTimeout(
        `/api/t/${slug}/orders?limit=100`,
        undefined,
        7000
      );
      if (!res.ok) throw new Error("offline");
      const data = await safeJson<{ orders?: OrderRow[] }>(res);
      const serverOrders = data?.orders || [];
      await saveOrdersSnapshot(slug, serverOrders);
      const merged = await mergeOfflineOrders(slug, serverOrders);
      setOrders(merged);
    } catch {
      const merged = await mergeOfflineOrders(slug, null);
      setOrders(merged);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadOrders();
    const onSynced = () => loadOrders();
    window.addEventListener("billkhana:synced", onSynced);
    window.addEventListener("online", onSynced);
    return () => {
      window.removeEventListener("billkhana:synced", onSynced);
      window.removeEventListener("online", onSynced);
    };
  }, [loadOrders]);

  async function handleCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(
        `/api/t/${slug}/orders/${cancelTarget.id}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to cancel order");
        return;
      }
      toast.success("Order cancelled");
      setCancelTarget(null);
      setReason("");
      loadOrders();
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Orders</h1>
        <p className="text-sm text-stone-500">
          Review bills, offline-synced orders, and cancellations
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Bill #</th>
                <th className="px-4 py-3">Cashier</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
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
                  <td className="px-4 py-3 text-xs">{o.cashier_name || "-"}</td>
                  <td className="px-4 py-3 text-xs">
                    {o.customer_name || "Walk-in"}
                  </td>
                  <td className="px-4 py-3 text-xs uppercase">
                    {o.payment_type}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatMoney(o.total)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        o.is_pending_offline
                          ? "bg-amber-100 text-amber-800"
                          : o.status === "completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {o.is_pending_offline && <WifiOff className="h-3 w-3" />}
                      {o.is_pending_offline ? "Pending Sync" : o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Link
                      href={
                        o.is_pending_offline && o.client_order_id
                          ? `/${slug}/receipt/offline-${o.client_order_id}`
                          : `/${slug}/receipt/${o.id}`
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Receipt
                    </Link>
                    {o.status === "completed" && !o.is_pending_offline && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTarget(o);
                          setReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-base font-bold text-stone-900 mb-1">
              Cancel Order {cancelTarget.order_number}
            </h2>
            <p className="text-xs text-stone-500 mb-4">
              Enter a reason for cancelling this bill.
            </p>
            <form onSubmit={handleCancel} className="space-y-4">
              <input
                type="text"
                required
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason (e.g. Customer changed order)"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancel"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
