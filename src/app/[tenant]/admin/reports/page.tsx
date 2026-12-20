"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { fetchWithTimeout, safeJson } from "@/lib/offline-sync";
import {
  mergeOfflineReports,
  saveReportSnapshot,
  type ReportData,
  type ReportItemRow as ItemRow,
  type ReportSummaryData as ReportSummary,
} from "@/lib/offline-analytics";

export default function TenantAdminReportsPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const todayLocal = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [mode, setMode] = useState<"day" | "month">("day");
  const [value, setValue] = useState(todayLocal);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [sym, setSym] = useState("Rs.");
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }
      const res = await fetchWithTimeout(
        `/api/t/${slug}/reports?mode=${mode}&value=${encodeURIComponent(value)}`,
        undefined,
        7000
      );
      if (!res.ok) throw new Error("offline");
      const d = await safeJson<ReportData>(res);
      if (!d?.summary) throw new Error("offline");
      await saveReportSnapshot(slug, mode, value, d);
      const merged = await mergeOfflineReports(slug, mode, value, d);
      setSummary(merged.summary);
      setItems(merged.items);
      if (merged.currencySymbol) setSym(merged.currencySymbol);
    } catch {
      const merged = await mergeOfflineReports(slug, mode, value, null);
      setSummary(merged.summary);
      setItems(merged.items);
      if (merged.currencySymbol) setSym(merged.currencySymbol);
    } finally {
      setLoading(false);
    }
  }, [slug, mode, value]);

  useEffect(() => {
    setLoading(true);
    loadReport();
    const onSynced = () => loadReport();
    window.addEventListener("billkhana:synced", onSynced);
    window.addEventListener("online", onSynced);
    return () => {
      window.removeEventListener("billkhana:synced", onSynced);
      window.removeEventListener("online", onSynced);
    };
  }, [loadReport]);

  function exportCsv() {
    const rows = [
      ["Item", "Quantity Sold", "Revenue"],
      ...items.map((i) => [
        `"${i.product_name.replace(/"/g, '""')}"`,
        String(i.quantity),
        String(i.revenue),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-report-${value}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Sales Reports</h1>
          <p className="text-sm text-stone-500">
            Daily and monthly revenue breakdown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mode}
            onChange={(e) => {
              const m = e.target.value as "day" | "month";
              setMode(m);
              setValue(m === "month" ? todayLocal.slice(0, 7) : todayLocal);
            }}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="day">Daily</option>
            <option value="month">Monthly</option>
          </select>

          <input
            type={mode === "month" ? "month" : "date"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-stone-800"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
        </div>
      ) : (
        <>
          {summary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white p-4 border border-stone-200">
                <div className="text-xs text-stone-500">Total Revenue</div>
                <div className="text-xl font-bold text-stone-900 mt-1">
                  {formatMoney(summary.total_revenue, sym)}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-4 border border-stone-200">
                <div className="text-xs text-stone-500">Cash Revenue</div>
                <div className="text-xl font-bold text-emerald-700 mt-1">
                  {formatMoney(summary.cash_revenue, sym)}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-4 border border-stone-200">
                <div className="text-xs text-stone-500">Credit Revenue</div>
                <div className="text-xl font-bold text-amber-700 mt-1">
                  {formatMoney(summary.credit_revenue, sym)}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-4 border border-stone-200">
                <div className="text-xs text-stone-500">Orders</div>
                <div className="text-xl font-bold text-stone-900 mt-1">
                  {summary.total_orders}{" "}
                  <span className="text-xs text-red-500 font-normal">
                    ({summary.cancelled_orders} cancelled)
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3 text-right">Quantity Sold</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {item.product_name}
                    </td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatMoney(item.revenue, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
