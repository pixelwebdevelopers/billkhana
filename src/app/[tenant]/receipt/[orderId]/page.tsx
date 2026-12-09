"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, Loader2 } from "lucide-react";
import {
  ReceiptView,
  type ReceiptItem,
  type ReceiptOrder,
} from "@/components/ReceiptView";
import type { AppSettings } from "@/lib/settings";
import { getOfflineReceipt, getPosCache } from "@/lib/offline-db";

export default function TenantReceiptPage() {
  const params = useParams<{ tenant: string; orderId: string }>();
  const { tenant: slug, orderId } = params;

  const [order, setOrder] = useState<ReceiptOrder | null>(null);
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [customerBalance, setCustomerBalance] = useState<number | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        if (orderId.startsWith("offline-")) {
          const clientOrderId = orderId.replace(/^offline-/, "");
          const [off, cache] = await Promise.all([
            getOfflineReceipt(clientOrderId),
            getPosCache(slug),
          ]);
          if (!off) {
            setError("Offline receipt not found");
            return;
          }
          setOrder({
            id: off.client_order_id,
            order_number: off.offline_order_number,
            cashier_name: off.cashier_name,
            customer_name: off.customer_name,
            order_type: off.order_type,
            table_no: off.table_no,
            subtotal: off.subtotal,
            discount: off.discount,
            tax_amount: off.tax_amount,
            total: off.total,
            payment_type: off.payment_type,
            amount_paid: off.amount_paid,
            status: "completed",
            notes: off.notes,
            created_at: off.offline_created_at,
            is_offline: true,
          });
          setItems(
            off.items.map((i, idx) => ({
              id: idx + 1,
              product_name: i.product_name,
              unit_price: i.unit_price,
              quantity: i.quantity,
              line_total: i.line_total,
            }))
          );
          setSettings(
            cache?.settings || {
              restaurant_name: slug,
              restaurant_address: "",
              restaurant_phone: "",
              restaurant_logo: "",
              receipt_footer: "Thank you!",
              receipt_paper_width: "80",
              receipt_print_mode: "single",
              currency_symbol: "Rs.",
              tax_percent: "0",
              auto_print: "true",
            }
          );
          return;
        }

        const res = await fetch(`/api/t/${slug}/orders/${orderId}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Receipt not found");
          return;
        }
        setOrder(data.order);
        setItems(data.items || []);
        setCustomerBalance(data.customerBalance ?? null);
        setSettings(data.settings);
      } catch {
        setError("Failed to load receipt");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug, orderId]);

  useEffect(() => {
    if (!loading && order && settings?.auto_print === "true") {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [loading, order, settings]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  if (error || !order || !settings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-4">
        <p className="text-stone-600 font-medium">{error || "Not found"}</p>
        <Link
          href={`/${slug}/pos`}
          className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to POS
        </Link>
      </div>
    );
  }

  const formattedDate = new Date(order.created_at).toLocaleString();

  return (
    <div className="min-h-screen bg-stone-100 py-6 px-4">
      <div className="no-print max-w-md mx-auto mb-4 flex items-center justify-between">
        <Link
          href={`/${slug}/pos`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-200 px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="h-4 w-4" />
          New Order (POS)
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>

      <ReceiptView
        order={order}
        items={items}
        customerBalance={customerBalance}
        settings={settings}
        formattedDate={formattedDate}
      />
    </div>
  );
}
