import crypto from "crypto";
import { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { withTransaction } from "./db";
import { getTenantSettings } from "./settings";
import { toCents, toDecimalString } from "./money";

export interface OrderInputItem {
  product_id: number;
  quantity: number;
}

export interface CreateOrderInput {
  tenantId: number;
  userId: number;
  client_order_id?: string | null;
  order_type: "dine_in" | "takeaway";
  table_no?: string | null;
  customer_id?: number | null;
  discount?: number;
  payment_type: "cash" | "credit";
  amount_paid?: number;
  notes?: string | null;
  items: OrderInputItem[];
  synced_from_offline?: boolean;
  offline_created_at?: string | null;
}

export interface CreatedOrderResult {
  orderId: number;
  orderNumber: string;
  duplicate: boolean;
}

async function generateOrderNumber(
  conn: PoolConnection,
  tenantId: number
): Promise<string> {
  const today = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const [rows] = await conn.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS cnt FROM orders WHERE tenant_id = ?",
    [tenantId]
  );
  const seq = Number(rows[0]?.cnt || 0) + 1;
  return `ORD-${today}-${String(seq).padStart(4, "0")}-${suffix}`;
}

export async function createTenantOrder(
  input: CreateOrderInput
): Promise<CreatedOrderResult> {
  const settings = await getTenantSettings(input.tenantId);
  const taxPercent = Math.max(0, Number(settings.tax_percent || 0));

  return withTransaction(async (conn) => {
    // Idempotency check for offline PWA sync
    if (input.client_order_id) {
      const [existing] = await conn.query<RowDataPacket[]>(
        `SELECT id, order_number FROM orders
         WHERE tenant_id = ? AND client_order_id = ? LIMIT 1`,
        [input.tenantId, input.client_order_id]
      );
      if (existing.length > 0) {
        return {
          orderId: Number(existing[0].id),
          orderNumber: String(existing[0].order_number),
          duplicate: true,
        };
      }
    }

    // Fetch & validate products belonging to this tenant
    const productIds = Array.from(new Set(input.items.map((i) => i.product_id)));
    if (productIds.length === 0) {
      throw new Error("Order must contain at least one item");
    }

    const placeholders = productIds.map(() => "?").join(",");
    const [prodRows] = await conn.query<RowDataPacket[]>(
      `SELECT id, name, price FROM products
       WHERE tenant_id = ? AND id IN (${placeholders})`,
      [input.tenantId, ...productIds]
    );

    const productMap = new Map<number, { name: string; priceCents: number }>();
    for (const p of prodRows) {
      productMap.set(Number(p.id), {
        name: String(p.name),
        priceCents: toCents(p.price),
      });
    }

    let subtotalCents = 0;
    const resolvedItems: Array<{
      product_id: number;
      product_name: string;
      unit_price: string;
      quantity: number;
      line_total: string;
    }> = [];

    for (const item of input.items) {
      const prod = productMap.get(item.product_id);
      if (!prod) {
        throw new Error(`Product ID ${item.product_id} not found`);
      }
      const lineCents = prod.priceCents * item.quantity;
      subtotalCents += lineCents;
      resolvedItems.push({
        product_id: item.product_id,
        product_name: prod.name,
        unit_price: toDecimalString(prod.priceCents),
        quantity: item.quantity,
        line_total: toDecimalString(lineCents),
      });
    }

    const discountCents = Math.min(
      subtotalCents,
      Math.max(0, toCents(input.discount || 0))
    );
    const taxableCents = subtotalCents - discountCents;
    const taxCents = Math.round((taxableCents * taxPercent) / 100);
    const totalCents = taxableCents + taxCents;

    const amountPaidCents =
      input.payment_type === "cash"
        ? Math.max(totalCents, toCents(input.amount_paid ?? 0))
        : Math.max(0, Math.min(totalCents, toCents(input.amount_paid ?? 0)));

    if (input.payment_type === "credit" && !input.customer_id) {
      throw new Error("Customer is required for credit orders");
    }

    if (input.customer_id) {
      const [custRows] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM customers WHERE id = ? AND tenant_id = ? LIMIT 1",
        [input.customer_id, input.tenantId]
      );
      if (custRows.length === 0) {
        throw new Error("Selected customer not found");
      }
    }

    const orderNumber = await generateOrderNumber(conn, input.tenantId);

    const createdAtMysql = input.offline_created_at
      ? new Date(input.offline_created_at)
          .toISOString()
          .slice(0, 19)
          .replace("T", " ")
      : null;

    const [orderRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO orders
        (tenant_id, order_number, client_order_id, user_id, customer_id, order_type, table_no,
         subtotal, discount, tax_amount, total, payment_type, amount_paid, status, notes,
         synced_from_offline, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
      [
        input.tenantId,
        orderNumber,
        input.client_order_id || null,
        input.userId,
        input.customer_id || null,
        input.order_type,
        input.table_no || null,
        toDecimalString(subtotalCents),
        toDecimalString(discountCents),
        toDecimalString(taxCents),
        toDecimalString(totalCents),
        input.payment_type,
        toDecimalString(amountPaidCents),
        input.notes || null,
        input.synced_from_offline ? 1 : 0,
        createdAtMysql,
      ]
    );

    const orderId = orderRes.insertId;

    for (const ri of resolvedItems) {
      await conn.execute(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          ri.product_id,
          ri.product_name,
          ri.unit_price,
          ri.quantity,
          ri.line_total,
        ]
      );
    }

    // Record credit sale in customer_ledger if credit payment
    if (input.payment_type === "credit" && input.customer_id) {
      const creditDueCents = totalCents - amountPaidCents;
      if (creditDueCents > 0) {
        await conn.execute(
          `INSERT INTO customer_ledger (tenant_id, customer_id, order_id, type, amount, note, created_by)
           VALUES (?, ?, ?, 'credit_sale', ?, ?, ?)`,
          [
            input.tenantId,
            input.customer_id,
            orderId,
            toDecimalString(creditDueCents),
            `Credit order ${orderNumber}`,
            input.userId,
          ]
        );
      }
    }

    return { orderId, orderNumber, duplicate: false };
  });
}
