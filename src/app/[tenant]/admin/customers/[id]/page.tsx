"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Banknote } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatMoney } from "@/lib/money";

interface LedgerEntry {
  id: number;
  type: "credit_sale" | "payment" | "adjustment";
  amount: number;
  note: string | null;
  order_number: string | null;
  created_by_name: string | null;
  created_at: string;
}

export default function TenantCustomerLedgerPage() {
  const { tenant: slug, id } = useParams<{ tenant: string; id: string }>();
  const toast = useToast();

  const [customer, setCustomer] = useState<{
    id: number;
    name: string;
    phone: string;
  } | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/t/${slug}/customers/${id}`);
      const data = await res.json();
      setCustomer(data.customer);
      setLedger(data.ledger || []);
      setBalance(Number(data.balance || 0));
    } finally {
      setLoading(false);
    }
  }, [slug, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/t/${slug}/customers/${id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), note }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to record payment");
        return;
      }
      toast.success("Payment recorded");
      setAmount("");
      setNote("");
      load();
    } finally {
      setSaving(false);
    }
  }

  if (loading || !customer) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        href={`/${slug}/admin/customers`}
        className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Customers
      </Link>

      <div className="rounded-2xl bg-white p-6 border border-stone-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-stone-900">{customer.name}</h1>
          <p className="text-xs text-stone-500">{customer.phone || "No phone"}</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-stone-500">Outstanding Balance</div>
          <div className="text-2xl font-extrabold text-amber-700">
            {formatMoney(balance)}
          </div>
        </div>
      </div>

      <form
        onSubmit={handlePayment}
        className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs font-medium text-stone-700 mb-1">
            Receive Payment Amount
          </label>
          <input
            type="number"
            required
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-stone-700 mb-1">
            Note
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Cash received"
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Banknote className="h-4 w-4" />
          {saving ? "Saving..." : "Record Payment"}
        </button>
      </form>

      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Reference / Note</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {ledger.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 text-xs text-stone-500">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      l.type === "payment"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {l.type.replace("_", " ")}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs">
                  {l.order_number ? `${l.order_number} · ` : ""}
                  {l.note || "-"}
                </td>
                <td className="px-4 py-3 text-right font-semibold">
                  {l.type === "payment" ? "-" : "+"}
                  {formatMoney(l.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
