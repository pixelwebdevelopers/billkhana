import { RowDataPacket } from "mysql2/promise";
import { query, execute } from "./db";
import { getEnv } from "./env";

export type PaperWidth = "58" | "76" | "80" | "A5" | "A4";
export type ReceiptPrintMode = "single" | "per_item";

export interface AppSettings {
  restaurant_name: string;
  restaurant_address: string;
  restaurant_phone: string;
  restaurant_logo: string;
  receipt_footer: string;
  receipt_paper_width: PaperWidth;
  receipt_print_mode: ReceiptPrintMode;
  currency_symbol: string;
  tax_percent: string;
  auto_print: string;
}

const VALID_PAPER_WIDTHS = new Set<PaperWidth>(["58", "76", "80", "A5", "A4"]);

export async function getTenantSettings(
  tenantId: number,
  fallbackName = "BillKhana Restaurant",
  fallbackLogo = ""
): Promise<AppSettings> {
  const env = getEnv();
  const rows = await query<RowDataPacket[]>(
    "SELECT setting_key, setting_value FROM tenant_settings WHERE tenant_id = ?",
    [tenantId]
  );

  const map: Record<string, string> = {};
  for (const row of rows) {
    map[String(row.setting_key)] = String(row.setting_value);
  }

  const rawWidth = map.receipt_paper_width as PaperWidth | undefined;
  const paperWidth: PaperWidth =
    rawWidth && VALID_PAPER_WIDTHS.has(rawWidth) ? rawWidth : "80";

  return {
    restaurant_name: map.restaurant_name || fallbackName,
    restaurant_address: map.restaurant_address || "",
    restaurant_phone: map.restaurant_phone || "",
    restaurant_logo: map.restaurant_logo || fallbackLogo || "",
    receipt_footer:
      map.receipt_footer || `Thank you for dining with ${fallbackName}!`,
    receipt_paper_width: paperWidth,
    receipt_print_mode:
      map.receipt_print_mode === "per_item" ? "per_item" : "single",
    currency_symbol: map.currency_symbol || env.CURRENCY_SYMBOL || "Rs.",
    tax_percent: map.tax_percent || "0",
    auto_print: map.auto_print || "true",
  };
}

export async function upsertTenantSetting(
  tenantId: number,
  key: string,
  value: string
): Promise<void> {
  await execute(
    `INSERT INTO tenant_settings (tenant_id, setting_key, setting_value)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [tenantId, key, value]
  );
}
