"use client";

import {
  getOfflineDb,
  getPendingOrders,
  getPosCache,
  getKvCache,
  setKvCache,
} from "./offline-db";

export interface DashboardData {
  cards: {
    todaySales: number;
    todayOrders: number;
    cashCollectedToday: number;
    creditGivenToday: number;
    monthSales: number;
    totalOutstandingCredit: number;
    todayExpenses?: number;
    monthExpenses?: number;
  };
  charts: {
    dailySeries: Array<{
      date: string;
      label: string;
      sales: number;
      cash: number;
      credit: number;
      orders: number;
    }>;
    topProducts: Array<{
      name: string;
      quantity: number;
      revenue: number;
    }>;
    paymentSplit: Array<{ name: string; value: number }>;
  };
  currencySymbol: string;
}

export interface OfflineAwareOrderRow {
  id: number;
  client_order_id?: string;
  order_number: string;
  order_type: string;
  table_no: string | null;
  total: number;
  payment_type: string;
  status: "completed" | "cancelled";
  synced_from_offline: number;
  is_pending_offline?: boolean;
  created_at: string;
  cashier_name: string | null;
  customer_name: string | null;
}

export interface ReportSummaryData {
  total_orders: number;
  total_revenue: number;
  total_discount: number;
  total_tax: number;
  cash_revenue: number;
  credit_revenue: number;
  cancelled_orders: number;
}

export interface ReportItemRow {
  product_name: string;
  quantity: number;
  revenue: number;
}

export interface ReportData {
  summary: ReportSummaryData;
  items: ReportItemRow[];
  currencySymbol: string;
}

function toLocalDateStr(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function buildEmptyDailySeries(days: 7 | 30): DashboardData["charts"]["dailySeries"] {
  const todayStr = toLocalDateStr(new Date());
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const series: DashboardData["charts"]["dailySeries"] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(ty, tm - 1, td - i));
    const dateStr = dt.toISOString().slice(0, 10);
    series.push({
      date: dateStr,
      label: dateStr.slice(5),
      sales: 0,
      cash: 0,
      credit: 0,
      orders: 0,
    });
  }
  return series;
}

export async function saveDashboardSnapshot(
  slug: string,
  days: 7 | 30,
  data: DashboardData
): Promise<void> {
  await setKvCache(`dashboard:${slug}:${days}`, data);
}

export async function mergeOfflineDashboard(
  slug: string,
  days: 7 | 30,
  serverData: DashboardData | null
): Promise<{ data: DashboardData; pendingOrdersCount: number; pendingExpensesCount: number }> {
  const [cachedSnapshot, posCache, pendingOrders, allExpenses] = await Promise.all([
    serverData
      ? Promise.resolve(serverData)
      : getKvCache<DashboardData>(`dashboard:${slug}:${days}`),
    getPosCache(slug),
    getPendingOrders(slug),
    getOfflineDb()
      .expenses.where("tenant_slug")
      .equals(slug)
      .toArray()
      .catch(() => []),
  ]);

  const base: DashboardData = cachedSnapshot
    ? {
        cards: { ...cachedSnapshot.cards },
        charts: {
          dailySeries: (cachedSnapshot.charts?.dailySeries || []).map((d) => ({ ...d })),
          topProducts: (cachedSnapshot.charts?.topProducts || []).map((p) => ({ ...p })),
          paymentSplit: (cachedSnapshot.charts?.paymentSplit || []).map((s) => ({ ...s })),
        },
        currencySymbol:
          cachedSnapshot.currencySymbol ||
          posCache?.settings?.currency_symbol ||
          "Rs.",
      }
    : {
        cards: {
          todaySales: 0,
          todayOrders: 0,
          cashCollectedToday: 0,
          creditGivenToday: 0,
          monthSales: 0,
          totalOutstandingCredit: 0,
          todayExpenses: 0,
          monthExpenses: 0,
        },
        charts: {
          dailySeries: buildEmptyDailySeries(days),
          topProducts: [],
          paymentSplit: [
            { name: "Cash", value: 0 },
            { name: "Credit", value: 0 },
          ],
        },
        currencySymbol: posCache?.settings?.currency_symbol || "Rs.",
      };

  const pendingExpenses = allExpenses.filter((e) => e.id < 0);
  if (pendingOrders.length === 0 && pendingExpenses.length === 0) {
    return {
      data: base,
      pendingOrdersCount: 0,
      pendingExpensesCount: 0,
    };
  }

  const todayStr = toLocalDateStr(new Date());
  const monthStr = todayStr.slice(0, 7);

  const dayMap = new Map(base.charts.dailySeries.map((d) => [d.date, d]));
  const productMap = new Map(
    base.charts.topProducts.map((p) => [p.name, { ...p }])
  );

  let cashSplit =
    base.charts.paymentSplit.find((p) => p.name === "Cash")?.value || 0;
  let creditSplit =
    base.charts.paymentSplit.find((p) => p.name === "Credit")?.value || 0;

  for (const order of pendingOrders) {
    const orderTotal = Number(order.total || 0);
    const paid = Number(order.amount_paid || 0);
    const cashPart =
      order.payment_type === "cash" ? orderTotal : Math.min(orderTotal, paid);
    const creditPart =
      order.payment_type === "credit" ? Math.max(0, orderTotal - paid) : 0;

    const orderDate = toLocalDateStr(new Date(order.offline_created_at));

    if (orderDate === todayStr) {
      base.cards.todaySales += orderTotal;
      base.cards.todayOrders += 1;
      base.cards.cashCollectedToday += cashPart;
      base.cards.creditGivenToday += creditPart;
    }
    if (orderDate.startsWith(monthStr)) {
      base.cards.monthSales += orderTotal;
    }
    base.cards.totalOutstandingCredit += creditPart;

    const dayBucket = dayMap.get(orderDate);
    if (dayBucket) {
      dayBucket.sales += orderTotal;
      dayBucket.cash += cashPart;
      dayBucket.credit += creditPart;
      dayBucket.orders += 1;
      cashSplit += cashPart;
      creditSplit += creditPart;
    }

    for (const item of order.items || []) {
      const existing = productMap.get(item.product_name);
      if (existing) {
        existing.quantity += Number(item.quantity || 0);
        existing.revenue += Number(item.line_total || 0);
      } else {
        productMap.set(item.product_name, {
          name: item.product_name,
          quantity: Number(item.quantity || 0),
          revenue: Number(item.line_total || 0),
        });
      }
    }
  }

  for (const exp of pendingExpenses) {
    const amt = Number(exp.amount || 0);
    if (exp.expense_date === todayStr) {
      base.cards.todayExpenses = (base.cards.todayExpenses || 0) + amt;
    }
    if (exp.expense_date?.startsWith(monthStr)) {
      base.cards.monthExpenses = (base.cards.monthExpenses || 0) + amt;
    }
  }

  base.charts.topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10);
  base.charts.paymentSplit = [
    { name: "Cash", value: cashSplit },
    { name: "Credit", value: creditSplit },
  ];

  return {
    data: base,
    pendingOrdersCount: pendingOrders.length,
    pendingExpensesCount: pendingExpenses.length,
  };
}

export async function saveOrdersSnapshot(
  slug: string,
  orders: OfflineAwareOrderRow[]
): Promise<void> {
  await setKvCache(`orders:${slug}`, orders);
}

export async function mergeOfflineOrders(
  slug: string,
  serverOrders: OfflineAwareOrderRow[] | null
): Promise<OfflineAwareOrderRow[]> {
  const [baseOrders, pendingOrders] = await Promise.all([
    serverOrders
      ? Promise.resolve(serverOrders)
      : getKvCache<OfflineAwareOrderRow[]>(`orders:${slug}`).then(
          (v) => v || []
        ),
    getPendingOrders(slug),
  ]);

  const seenNumbers = new Set(baseOrders.map((o) => o.order_number));
  const pendingRows: OfflineAwareOrderRow[] = pendingOrders
    .filter((o) => !seenNumbers.has(o.offline_order_number))
    .map((o, idx) => ({
      id: -(idx + 1),
      client_order_id: o.client_order_id,
      order_number: o.offline_order_number,
      order_type: o.order_type,
      table_no: o.table_no,
      total: o.total,
      payment_type: o.payment_type,
      status: "completed" as const,
      synced_from_offline: 1,
      is_pending_offline: true,
      created_at: o.offline_created_at,
      cashier_name: o.cashier_name,
      customer_name: o.customer_name,
    }))
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  return [...pendingRows, ...baseOrders];
}

export async function saveReportSnapshot(
  slug: string,
  mode: "day" | "month",
  value: string,
  data: ReportData
): Promise<void> {
  await setKvCache(`reports:${slug}:${mode}:${value}`, data);
}

export async function mergeOfflineReports(
  slug: string,
  mode: "day" | "month",
  value: string,
  serverReport: ReportData | null
): Promise<ReportData> {
  const [cachedReport, posCache, pendingOrders] = await Promise.all([
    serverReport
      ? Promise.resolve(serverReport)
      : getKvCache<ReportData>(`reports:${slug}:${mode}:${value}`),
    getPosCache(slug),
    getPendingOrders(slug),
  ]);

  const base: ReportData = cachedReport
    ? {
        summary: { ...cachedReport.summary },
        items: (cachedReport.items || []).map((i) => ({ ...i })),
        currencySymbol:
          cachedReport.currencySymbol ||
          posCache?.settings?.currency_symbol ||
          "Rs.",
      }
    : {
        summary: {
          total_orders: 0,
          total_revenue: 0,
          total_discount: 0,
          total_tax: 0,
          cash_revenue: 0,
          credit_revenue: 0,
          cancelled_orders: 0,
        },
        items: [],
        currencySymbol: posCache?.settings?.currency_symbol || "Rs.",
      };

  const itemMap = new Map(base.items.map((i) => [i.product_name, { ...i }]));

  for (const order of pendingOrders) {
    const orderDate = toLocalDateStr(new Date(order.offline_created_at));
    const matches =
      mode === "day" ? orderDate === value : orderDate.startsWith(value);
    if (!matches) continue;

    const total = Number(order.total || 0);
    const paid = Number(order.amount_paid || 0);
    const cashPart =
      order.payment_type === "cash" ? total : Math.min(total, paid);
    const creditPart =
      order.payment_type === "credit" ? Math.max(0, total - paid) : 0;

    base.summary.total_orders += 1;
    base.summary.total_revenue += total;
    base.summary.total_discount += Number(order.discount || 0);
    base.summary.total_tax += Number(order.tax_amount || 0);
    base.summary.cash_revenue += cashPart;
    base.summary.credit_revenue += creditPart;

    for (const it of order.items || []) {
      const existing = itemMap.get(it.product_name);
      if (existing) {
        existing.quantity += Number(it.quantity || 0);
        existing.revenue += Number(it.line_total || 0);
      } else {
        itemMap.set(it.product_name, {
          product_name: it.product_name,
          quantity: Number(it.quantity || 0),
          revenue: Number(it.line_total || 0),
        });
      }
    }
  }

  base.items = Array.from(itemMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );
  return base;
}
