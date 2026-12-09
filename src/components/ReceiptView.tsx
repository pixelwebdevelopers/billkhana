"use client";

import React from "react";
import { formatMoney } from "@/lib/money";
import type { AppSettings } from "@/lib/settings";

export interface ReceiptOrder {
  id: number | string;
  order_number: string;
  cashier_name: string;
  customer_name: string | null;
  order_type: "dine_in" | "takeaway";
  table_no: string | null;
  subtotal: number;
  discount: number;
  tax_amount: number;
  total: number;
  payment_type: "cash" | "credit";
  amount_paid: number;
  status: "completed" | "cancelled";
  notes: string | null;
  created_at: string;
  is_offline?: boolean;
}

export interface ReceiptItem {
  id: number | string;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

interface ReceiptViewProps {
  order: ReceiptOrder;
  items: ReceiptItem[];
  customerBalance: number | null;
  settings: AppSettings;
  formattedDate: string;
}

function truncateTitle(name: string, maxChars: number): string {
  if (name.length <= maxChars) return name;
  return `${name.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

const PAPER_ITEM_LAYOUT: Record<
  AppSettings["receipt_paper_width"],
  {
    maxNameChars: number;
    textClass: string;
    qtyW: string;
    rateW: string;
    totalW: string;
  }
> = {
  "58": { maxNameChars: 20, textClass: "text-[10px]", qtyW: "w-7", rateW: "w-12", totalW: "w-14" },
  "76": { maxNameChars: 30, textClass: "text-[11px]", qtyW: "w-8", rateW: "w-14", totalW: "w-16" },
  "80": { maxNameChars: 34, textClass: "text-[11px]", qtyW: "w-8", rateW: "w-16", totalW: "w-16" },
  A5: { maxNameChars: 48, textClass: "text-[12px]", qtyW: "w-10", rateW: "w-20", totalW: "w-24" },
  A4: { maxNameChars: 65, textClass: "text-[13px]", qtyW: "w-12", rateW: "w-24", totalW: "w-28" },
};

export function ReceiptView({
  order,
  items,
  customerBalance,
  settings,
  formattedDate,
}: ReceiptViewProps) {
  const size = settings.receipt_paper_width;
  const itemLayout = PAPER_ITEM_LAYOUT[size] || PAPER_ITEM_LAYOUT["80"];
  const isSheet = size === "A4" || size === "A5";
  const pageSizeCss =
    size === "A4"
      ? "A4 portrait"
      : size === "A5"
      ? "A5 portrait"
      : `${size}mm auto`;
  const pageMarginCss = isSheet ? "10mm" : "0";
  const wrapperWidth =
    size === "A4" ? "190mm" : size === "A5" ? "128mm" : `${size}mm`;
  const sym = settings.currency_symbol;

  const total = Number(order.total || 0);
  const amountPaid = Number(order.amount_paid || 0);
  const changeDue =
    order.payment_type === "cash" ? Math.max(0, amountPaid - total) : 0;
  const orderBalanceDue =
    order.payment_type === "credit" ? Math.max(0, total - amountPaid) : 0;

  const slips: Array<{
    items: ReceiptItem[];
    slipIndex?: number;
    slipTotal?: number;
  }> =
    settings.receipt_print_mode === "per_item" && items.length > 1
      ? items.map((item, idx) => ({
          items: [item],
          slipIndex: idx + 1,
          slipTotal: items.length,
        }))
      : [{ items }];

  return (
    <>
      <style jsx global>{`
        @page {
          size: ${pageSizeCss};
          margin: ${pageMarginCss};
        }
      `}</style>

      <div className="space-y-6">
        {slips.map((slip, sIdx) => (
          <div
            key={sIdx}
            style={{ width: wrapperWidth }}
            className="receipt-print-wrapper mx-auto bg-white text-black p-4 border border-stone-200 shadow-sm font-mono text-xs break-after-page"
          >
            {/* Header with optional Tenant Logo */}
            <div className="text-center border-b border-dashed border-black pb-3 mb-3">
              {settings.restaurant_logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.restaurant_logo}
                  alt={settings.restaurant_name}
                  className="h-12 w-12 mx-auto mb-1.5 rounded-lg object-contain"
                />
              )}
              <div className="text-sm font-bold uppercase">
                {settings.restaurant_name}
              </div>
              {settings.restaurant_address && (
                <div className="text-[10px] mt-0.5">
                  {settings.restaurant_address}
                </div>
              )}
              {settings.restaurant_phone && (
                <div className="text-[10px]">
                  Tel: {settings.restaurant_phone}
                </div>
              )}
              {order.is_offline && (
                <div className="mt-1 inline-block border border-black px-1.5 py-0.5 text-[10px] font-bold">
                  OFFLINE RECEIPT (PENDING SYNC)
                </div>
              )}
              {slip.slipTotal && (
                <div className="mt-1 text-[10px] font-bold">
                  SLIP {slip.slipIndex} OF {slip.slipTotal}
                </div>
              )}
            </div>

            {/* Meta */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-black pb-2 mb-2">
              <div className="flex justify-between">
                <span>Bill #:</span>
                <span className="font-bold">{order.order_number}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Type:</span>
                <span className="uppercase">
                  {order.order_type === "dine_in"
                    ? `Dine-In${order.table_no ? ` (T-${order.table_no})` : ""}`
                    : "Takeaway"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cashier:</span>
                <span>{order.cashier_name}</span>
              </div>
              {order.customer_name && (
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span>{order.customer_name}</span>
                </div>
              )}
            </div>

            {/* Items */}
            <div className={`border-b border-dashed border-black pb-2 mb-2 ${itemLayout.textClass}`}>
              <div className="flex font-bold border-b border-black pb-1 mb-1">
                <span className="flex-1">Item</span>
                <span className={`${itemLayout.qtyW} text-right`}>Qty</span>
                <span className={`${itemLayout.rateW} text-right`}>Rate</span>
                <span className={`${itemLayout.totalW} text-right`}>Amt</span>
              </div>
              {slip.items.map((item, idx) => (
                <div key={idx} className="flex py-0.5">
                  <span className="flex-1 pr-1">
                    {truncateTitle(item.product_name, itemLayout.maxNameChars)}
                  </span>
                  <span className={`${itemLayout.qtyW} text-right`}>
                    {item.quantity}
                  </span>
                  <span className={`${itemLayout.rateW} text-right`}>
                    {Number(item.unit_price).toFixed(0)}
                  </span>
                  <span className={`${itemLayout.totalW} text-right font-semibold`}>
                    {Number(item.line_total).toFixed(0)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals (shown on single bill or last slip) */}
            {(!slip.slipTotal || slip.slipIndex === slip.slipTotal) && (
              <div className="space-y-1 text-[11px] border-b border-dashed border-black pb-2 mb-2">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMoney(order.subtotal, sym)}</span>
                </div>
                {Number(order.discount) > 0 && (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatMoney(order.discount, sym)}</span>
                  </div>
                )}
                {Number(order.tax_amount) > 0 && (
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span>{formatMoney(order.tax_amount, sym)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-bold border-t border-black pt-1">
                  <span>TOTAL</span>
                  <span>{formatMoney(total, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Payment ({order.payment_type.toUpperCase()})</span>
                  <span>{formatMoney(amountPaid, sym)}</span>
                </div>
                {changeDue > 0 && (
                  <div className="flex justify-between">
                    <span>Change</span>
                    <span>{formatMoney(changeDue, sym)}</span>
                  </div>
                )}
                {orderBalanceDue > 0 && (
                  <div className="flex justify-between font-bold">
                    <span>Balance Due</span>
                    <span>{formatMoney(orderBalanceDue, sym)}</span>
                  </div>
                )}
                {customerBalance !== null && (
                  <div className="flex justify-between font-bold">
                    <span>Total Account Due</span>
                    <span>{formatMoney(customerBalance, sym)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="text-center text-[10px] pt-1">
              {settings.receipt_footer && <div>{settings.receipt_footer}</div>}
              <div className="mt-1 opacity-75">BillKhana POS</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
