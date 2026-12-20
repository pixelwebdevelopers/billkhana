"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  TrendingUp,
  ShoppingBag,
  Banknote,
  CreditCard,
  Calendar,
  AlertCircle,
  Loader2,
  Wallet,
  WifiOff,
} from "lucide-react";
import { formatMoney } from "@/lib/money";
import { fetchWithTimeout, safeJson } from "@/lib/offline-sync";
import {
  mergeOfflineDashboard,
  saveDashboardSnapshot,
  type DashboardData,
} from "@/lib/offline-analytics";

const PIE_COLORS = ["#059669", "#ea580c"];

export default function TenantAdminDashboardPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const [days, setDays] = useState<7 | 30>(7);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [pendingLocalCount, setPendingLocalCount] = useState(0);

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("offline");
      }
      const res = await fetchWithTimeout(
        `/api/t/${slug}/dashboard?days=${days}`,
        undefined,
        7000
      );
      if (res.status === 401) {
        let hasLocalSession = false;
        try {
          hasLocalSession = Boolean(
            localStorage.getItem(`bk_active_session_${slug}`) ||
              localStorage.getItem(`bk_offline_auth_${slug}`)
          );
        } catch {
          // ignore
        }
        if (hasLocalSession && !navigator.onLine) {
          throw new Error("offline");
        }
        window.location.assign(`/${slug}/login`);
        return;
      }
      const json = await safeJson<DashboardData & { error?: string }>(res);
      if (!res.ok || !json?.cards) {
        throw new Error(json?.error || "offline");
      }
      await saveDashboardSnapshot(slug, days, json);
      const merged = await mergeOfflineDashboard(slug, days, json);
      setData(merged.data);
      setPendingLocalCount(
        merged.pendingOrdersCount + merged.pendingExpensesCount
      );
      setIsOfflineMode(false);
    } catch {
      const merged = await mergeOfflineDashboard(slug, days, null);
      setData(merged.data);
      setPendingLocalCount(
        merged.pendingOrdersCount + merged.pendingExpensesCount
      );
      setIsOfflineMode(true);
    } finally {
      setLoading(false);
    }
  }, [slug, days]);

  useEffect(() => {
    setLoading(true);
    loadDashboard();
    const onSynced = () => loadDashboard();
    window.addEventListener("billkhana:synced", onSynced);
    window.addEventListener("online", onSynced);
    return () => {
      window.removeEventListener("billkhana:synced", onSynced);
      window.removeEventListener("online", onSynced);
    };
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  if (error || !data?.cards) {
    return (
      <div className="rounded-2xl bg-white p-8 border border-stone-200 text-center space-y-2">
        <p className="text-sm font-semibold text-red-600">
          {error || "Unable to load dashboard data"}
        </p>
      </div>
    );
  }

  const sym = data.currencySymbol || "Rs.";

  const cards = [
    {
      label: "Today's Sales",
      value: formatMoney(data.cards.todaySales, sym),
      icon: TrendingUp,
      color: "bg-orange-50 text-orange-600",
    },
    {
      label: "Today's Orders",
      value: String(data.cards.todayOrders),
      icon: ShoppingBag,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Cash Collected Today",
      value: formatMoney(data.cards.cashCollectedToday, sym),
      icon: Banknote,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Credit Given Today",
      value: formatMoney(data.cards.creditGivenToday, sym),
      icon: CreditCard,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "This Month's Sales",
      value: formatMoney(data.cards.monthSales, sym),
      icon: Calendar,
      color: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Outstanding Credit",
      value: formatMoney(data.cards.totalOutstandingCredit, sym),
      icon: AlertCircle,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Today's Expenses",
      value: formatMoney(data.cards.todayExpenses || 0, sym),
      icon: Wallet,
      color: "bg-rose-50 text-rose-600",
    },
    {
      label: "This Month's Expenses",
      value: formatMoney(data.cards.monthExpenses || 0, sym),
      icon: Wallet,
      color: "bg-stone-100 text-stone-700",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-stone-900">Dashboard</h1>
            {(isOfflineMode || pendingLocalCount > 0) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                <WifiOff className="h-3.5 w-3.5" />
                {isOfflineMode
                  ? "Offline Mode (Live Local Totals)"
                  : `${pendingLocalCount} Pending Sync Included`}
              </span>
            )}
          </div>
          <p className="text-sm text-stone-500">
            Sales overview &amp; performance metrics
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setDays(7)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              days === 7
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setDays(30)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              days === 30
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            Last 30 Days
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${c.color}`}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <div className="text-xs font-medium text-stone-500">
                  {c.label}
                </div>
                <div className="text-xl font-extrabold text-stone-900 mt-0.5">
                  {c.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
          <h2 className="text-base font-bold text-stone-900 mb-4">
            Sales Trend (Last {days} Days)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.dailySeries}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ea580c" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ea580c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: number) => formatMoney(val, sym)} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Total Sales"
                  stroke="#ea580c"
                  strokeWidth={2.5}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
          <h2 className="text-base font-bold text-stone-900 mb-4">
            Cash vs Credit ({days}d)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.paymentSplit}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                >
                  {data.charts.paymentSplit.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => formatMoney(val, sym)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Products */}
      <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
        <h2 className="text-base font-bold text-stone-900 mb-4">
          Top-Selling Products (Last {days} Days)
        </h2>
        {data.charts.topProducts.length === 0 ? (
          <p className="text-sm text-stone-500 py-8 text-center">
            No completed orders in this period yet.
          </p>
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.charts.topProducts}
                layout="vertical"
                margin={{ left: 10, right: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip formatter={(val: number) => formatMoney(val, sym)} />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#ea580c"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
