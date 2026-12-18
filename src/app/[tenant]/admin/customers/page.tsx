"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Search,
  Loader2,
  X,
  ArrowRight,
  Users,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatMoney } from "@/lib/money";
import { getOfflineDb, enqueueSyncMutation } from "@/lib/offline-db";
import { fetchWithTimeout } from "@/lib/offline-sync";

interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  notes: string | null;
  total_credit: number;
  total_paid: number;
  balance: number;
}

export default function TenantAdminCustomersPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [sym, setSym] = useState("Rs.");
  const [search, setSearch] = useState("");
  const [onlyDue, setOnlyDue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      if (!navigator.onLine) throw new Error("offline");
      const [cRes, sRes] = await Promise.all([
        fetchWithTimeout(
          `/api/t/${slug}/customers?q=${encodeURIComponent(search)}`,
          undefined,
          6000
        ),
        fetchWithTimeout(`/api/t/${slug}/settings`, undefined, 6000),
      ]);
      if (!cRes.ok) throw new Error("fetch failed");
      const data = await cRes.json();
      const sData = sRes.ok ? await sRes.json() : {};
      const list: CustomerRow[] = data.customers || [];
      setCustomers(list);
      if (sData.settings?.currency_symbol) setSym(sData.settings.currency_symbol);

      if (!search.trim()) {
        const db = getOfflineDb();
        await db.transaction("rw", db.customers, async () => {
          await db.customers.where("tenant_slug").equals(slug).delete();
          if (list.length) {
            await db.customers.bulkPut(
              list.map((c) => ({ ...c, tenant_slug: slug }))
            );
          }
        });
      }
    } catch {
      const db = getOfflineDb();
      const local = await db.customers.where("tenant_slug").equals(slug).toArray();
      const q = search.trim().toLowerCase();
      setCustomers(
        local
          .filter(
            (c) =>
              !q ||
              c.name.toLowerCase().includes(q) ||
              c.phone.toLowerCase().includes(q)
          )
          .map((c) => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            notes: c.notes ?? null,
            total_credit: c.total_credit ?? 0,
            total_paid: c.total_paid ?? 0,
            balance: c.balance ?? 0,
          }))
      );
    } finally {
      setLoading(false);
    }
  }, [slug, search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      notes: form.notes.trim() || null,
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/customers`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        6000
      );
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to add customer");
        return;
      }
      toast.success("Customer added");
      setModalOpen(false);
      setForm({ name: "", phone: "", notes: "" });
      loadCustomers();
    } catch {
      const tempId = -Date.now();
      const db = getOfflineDb();
      await db.customers.put({
        id: tempId,
        tenant_slug: slug,
        name: payload.name,
        phone: payload.phone,
        notes: payload.notes,
        total_credit: 0,
        total_paid: 0,
        balance: 0,
      });
      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "customer",
        action: "create",
        local_id: tempId,
        payload,
      });
      setModalOpen(false);
      setForm({ name: "", phone: "", notes: "" });
      await loadCustomers();
      toast.info("Customer saved offline — will sync when online");
    } finally {
      setSaving(false);
    }
  }

  const creditedCustomers = customers.filter((c) => Number(c.balance) > 0);
  const totalOutstanding = creditedCustomers.reduce(
    (s, c) => s + Number(c.balance || 0),
    0
  );
  const displayed = onlyDue ? creditedCustomers : customers;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Customers &amp; Credit Accounts
          </h1>
          <p className="text-sm text-stone-500">
            See which customers have credit balances due and record payments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Total Receivable (Due)
            </div>
            <div className="text-xl font-extrabold text-amber-700 mt-0.5">
              {formatMoney(totalOutstanding, sym)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Credited Customers (Owing)
            </div>
            <div className="text-xl font-extrabold text-stone-900 mt-0.5">
              {creditedCustomers.length}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Total Customers
            </div>
            <div className="text-xl font-extrabold text-stone-900 mt-0.5">
              {customers.length}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name or phone..."
            className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setOnlyDue(false)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              !onlyDue
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            All ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyDue(true)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              onlyDue
                ? "bg-orange-600 text-white"
                : "text-stone-600 hover:bg-stone-50"
            }`}
          >
            Due Only ({creditedCustomers.length})
          </button>
        </div>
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
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Total Credit</th>
                  <th className="px-4 py-3">Total Paid</th>
                  <th className="px-4 py-3">Balance Due</th>
                  <th className="px-4 py-3 text-right">Ledger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {displayed.map((c) => (
                  <tr key={c.id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      {c.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {c.phone || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-700">
                      {formatMoney(c.total_credit || 0, sym)}
                    </td>
                    <td className="px-4 py-3 text-xs text-emerald-700 font-medium">
                      {formatMoney(c.total_paid || 0, sym)}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      <span
                        className={
                          Number(c.balance) > 0
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }
                      >
                        {formatMoney(c.balance, sym)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/${slug}/admin/customers/${c.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        View Ledger
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900">
                Add Customer
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Customer Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <textarea
                placeholder="Notes (optional)"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Customer"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
