"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Plus,
  Trash2,
  Wallet,
  Calendar,
  TrendingDown,
  Search,
  X,
  Loader2,
} from "lucide-react";
import { formatMoney } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { getOfflineDb, enqueueSyncMutation } from "@/lib/offline-db";
import { fetchWithTimeout } from "@/lib/offline-sync";

interface ExpenseRow {
  id: number;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  note: string | null;
  created_by_name: string | null;
}

const EXPENSE_CATEGORIES = [
  "Kitchen Supplies",
  "Meat & Poultry",
  "Vegetables & Groceries",
  "Gas & Fuel",
  "Electricity & Utilities",
  "Staff & Wages",
  "Maintenance",
  "Packaging",
  "Other",
];

export default function TenantAdminExpensesPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();

  const todayLocal = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [type, setType] = useState<"daily" | "monthly">("daily");
  const [date, setDate] = useState(todayLocal);
  const [month, setMonth] = useState(todayLocal.slice(0, 7));
  const [q, setQ] = useState("");
  const [sym, setSym] = useState("Rs.");

  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [summary, setSummary] = useState({
    todayTotal: 0,
    monthTotal: 0,
    periodTotal: 0,
  });
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Kitchen Supplies");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(todayLocal);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (!navigator.onLine) throw new Error("offline");
      const params = new URLSearchParams();
      params.set("type", type);
      if (type === "daily") params.set("date", date);
      else params.set("month", month);
      if (q.trim()) params.set("q", q.trim());

      const [eRes, sRes] = await Promise.all([
        fetchWithTimeout(
          `/api/t/${slug}/expenses?${params.toString()}`,
          undefined,
          6000
        ),
        fetchWithTimeout(`/api/t/${slug}/settings`, undefined, 6000),
      ]);
      if (!eRes.ok) throw new Error("fetch failed");
      const eData = await eRes.json();
      const sData = sRes.ok ? await sRes.json() : {};
      const list: ExpenseRow[] = eData.expenses || [];
      setExpenses(list);
      if (eData.summary) setSummary(eData.summary);
      if (sData.settings?.currency_symbol) setSym(sData.settings.currency_symbol);

      if (!q.trim()) {
        const db = getOfflineDb();
        await db.expenses.bulkPut(
          list.map((ex) => ({ ...ex, tenant_slug: slug }))
        );
      }
    } catch {
      const db = getOfflineDb();
      const allLocal = await db.expenses
        .where("tenant_slug")
        .equals(slug)
        .toArray();
      const searchLower = q.trim().toLowerCase();
      const filtered = allLocal
        .filter((ex) =>
          type === "daily"
            ? ex.expense_date === date
            : ex.expense_date.startsWith(month)
        )
        .filter(
          (ex) =>
            !searchLower ||
            ex.title.toLowerCase().includes(searchLower) ||
            ex.category.toLowerCase().includes(searchLower)
        )
        .sort((a, b) => b.id - a.id);

      setExpenses(
        filtered.map((ex) => ({
          ...ex,
          created_by_name: ex.created_by_name ?? "Offline",
        }))
      );
      const todayTotal = allLocal
        .filter((ex) => ex.expense_date === todayLocal)
        .reduce((s, ex) => s + Number(ex.amount || 0), 0);
      const monthTotal = allLocal
        .filter((ex) => ex.expense_date.startsWith(todayLocal.slice(0, 7)))
        .reduce((s, ex) => s + Number(ex.amount || 0), 0);
      const periodTotal = filtered.reduce(
        (s, ex) => s + Number(ex.amount || 0),
        0
      );
      setSummary({ todayTotal, monthTotal, periodTotal });
    } finally {
      setLoading(false);
    }
  }, [slug, type, date, month, q, todayLocal]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!title.trim() || !numAmt || numAmt <= 0) {
      toast.error("Enter a valid expense name and amount");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      category: category.trim() || "General",
      amount: numAmt,
      expenseDate,
      note: note.trim() || null,
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/expenses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        6000
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to log expense");
        return;
      }
      toast.success("Expense logged");
      setAddOpen(false);
      setTitle("");
      setAmount("");
      setNote("");
      load();
    } catch {
      const tempId = -Date.now();
      const db = getOfflineDb();
      await db.expenses.put({
        id: tempId,
        tenant_slug: slug,
        title: payload.title,
        category: payload.category,
        amount: payload.amount,
        expense_date: payload.expenseDate,
        note: payload.note,
      });
      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "expense",
        action: "create",
        local_id: tempId,
        payload,
      });
      setAddOpen(false);
      setTitle("");
      setAmount("");
      setNote("");
      await load();
      toast.info("Expense saved offline — will sync when online");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (!navigator.onLine || deleteTarget.id < 0) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/expenses/${deleteTarget.id}`,
        { method: "DELETE" },
        6000
      );
      if (!res.ok) {
        toast.error("Failed to delete expense");
        return;
      }
      toast.success("Expense deleted");
      setDeleteTarget(null);
      load();
    } catch {
      const db = getOfflineDb();
      await db.expenses.delete([slug, deleteTarget.id]);
      if (deleteTarget.id > 0) {
        await enqueueSyncMutation({
          tenant_slug: slug,
          entity: "expense",
          action: "delete",
          local_id: deleteTarget.id,
          payload: {},
        });
      }
      setDeleteTarget(null);
      await load();
      toast.info("Expense removed locally");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Expenses</h1>
          <p className="text-sm text-stone-500">
            Track daily kitchen supplies, utilities, wages, and operating costs
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setExpenseDate(todayLocal);
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Log Expense
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <TrendingDown className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Today&apos;s Expenses
            </div>
            <div className="text-xl font-extrabold text-stone-900 mt-0.5">
              {formatMoney(summary.todayTotal, sym)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              This Month&apos;s Expenses
            </div>
            <div className="text-xl font-extrabold text-stone-900 mt-0.5">
              {formatMoney(summary.monthTotal, sym)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Selected Period Total
            </div>
            <div className="text-xl font-extrabold text-stone-900 mt-0.5">
              {formatMoney(summary.periodTotal, sym)}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setType("daily")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              type === "daily"
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            Daily
          </button>
          <button
            type="button"
            onClick={() => setType("monthly")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              type === "monthly"
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            Monthly
          </button>
        </div>

        {type === "daily" ? (
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        ) : (
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        )}

        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search expense or category..."
            className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2 text-sm"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-orange-600" />
        </div>
      ) : expenses.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-12 text-center text-sm text-stone-500">
          No expenses logged for this period.
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3">Logged By</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 text-xs text-stone-600 font-mono">
                      {ex.expense_date}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      {ex.title}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                        {ex.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {ex.note || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {ex.created_by_name || "-"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-red-600">
                      {formatMoney(ex.amount, sym)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ex)}
                        className="p-1.5 text-stone-400 hover:text-red-600"
                        title="Delete expense"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-stone-900">Log Expense</h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddExpense} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chicken 20kg"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Amount ({sym}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Expense Date *
                </label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Vendor or receipt details"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense?"
        description={`Remove "${deleteTarget?.title}" (${formatMoney(
          deleteTarget?.amount || 0,
          sym
        )})?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
