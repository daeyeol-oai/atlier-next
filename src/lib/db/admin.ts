import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db/client";
import type { AuditEventInput, OrderStatus, PaymentStatus } from "@/lib/db/types";

const DAY_IN_MS = 24 * 60 * 60 * 1_000;

export function recordAuditEvent(input: AuditEventInput, db: DatabaseSync = getDb()): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO audit_events
      (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.actorUserId ?? null,
    input.action,
    input.entityType,
    input.entityId ?? null,
    JSON.stringify(input.metadata ?? {}),
    new Date().toISOString(),
  );
  return id;
}

export function listAuditEvents(
  options: { limit?: number; entityType?: string } = {},
  db: DatabaseSync = getDb(),
) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
  const rows = db
    .prepare(
      `SELECT a.*, u.email AS actor_email, u.name AS actor_name
       FROM audit_events a LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE (? IS NULL OR a.entity_type = ?)
       ORDER BY a.created_at DESC LIMIT ?`,
    )
    .all(options.entityType ?? null, options.entityType ?? null, limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: row.id as string,
    actorUserId: (row.actor_user_id as string | null) ?? null,
    actorEmail: (row.actor_email as string | null) ?? null,
    actorName: (row.actor_name as string | null) ?? null,
    action: row.action as string,
    entityType: row.entity_type as string,
    entityId: (row.entity_id as string | null) ?? null,
    metadata: parseJson(row.metadata_json as string, {}),
    createdAt: row.created_at as string,
  }));
}

export function listOrders(
  options: { limit?: number; status?: OrderStatus; paymentStatus?: PaymentStatus } = {},
  db: DatabaseSync = getDb(),
) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
  return db
    .prepare(
      `SELECT o.*, u.name AS customer_name
       FROM orders o LEFT JOIN users u ON u.id = o.user_id
       WHERE (? IS NULL OR o.status = ?) AND (? IS NULL OR o.payment_status = ?)
       ORDER BY o.created_at DESC LIMIT ?`,
    )
    .all(
      options.status ?? null,
      options.status ?? null,
      options.paymentStatus ?? null,
      options.paymentStatus ?? null,
      limit,
    )
    .map(mapOrderSummary);
}

export function getNetSalesSummary(
  options: { days?: number; now?: Date } = {},
  db: DatabaseSync = getDb(),
) {
  const days = Math.min(Math.max(Math.trunc(options.days ?? 30), 1), 365);
  const now = options.now ?? new Date();
  if (Number.isNaN(now.getTime())) {
    throw new TypeError("Net sales summary requires a valid date.");
  }
  const since = new Date(now.getTime() - days * DAY_IN_MS).toISOString();
  const until = now.toISOString();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS order_count, COALESCE(SUM(total_cents), 0) AS total_cents
       FROM orders
       WHERE created_at >= ?
         AND created_at <= ?
         AND payment_status = 'PAID'
         AND status <> 'CANCELLED'`,
    )
    .get(since, until) as { order_count: number; total_cents: number };

  return {
    days,
    since,
    until,
    orderCount: Number(row.order_count),
    totalCents: Number(row.total_cents),
  };
}

export function listCustomerCommerceSummaries(db: DatabaseSync = getDb()) {
  const rows = db
    .prepare(
      `SELECT user_id,
              COUNT(*) AS order_count,
              COALESCE(SUM(
                CASE
                  WHEN payment_status = 'PAID' AND status <> 'CANCELLED' THEN total_cents
                  ELSE 0
                END
              ), 0) AS net_spent_cents
       FROM orders
       WHERE user_id IS NOT NULL
       GROUP BY user_id`,
    )
    .all() as Array<{ user_id: string; order_count: number; net_spent_cents: number }>;

  return rows.map((row) => ({
    userId: row.user_id,
    orderCount: Number(row.order_count),
    netSpentCents: Number(row.net_spent_cents),
  }));
}

export function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  actorUserId?: string,
  db: DatabaseSync = getDb(),
): boolean {
  return withTransaction((transaction) => {
    const row = transaction
      .prepare("SELECT status FROM orders WHERE id = ?")
      .get(orderId) as { status: OrderStatus } | undefined;
    if (!row) return false;
    if (row.status === "CANCELLED" && status !== "CANCELLED") {
      throw new OrderStatusTransitionError(
        "Cancelled orders cannot be reopened because inventory has already been restored.",
      );
    }
    if (row.status === status) return true;

    if (status === "CANCELLED") {
      transaction.prepare(
        `UPDATE products
         SET stock = stock + (
           SELECT oi.quantity FROM order_items oi
           WHERE oi.order_id = ? AND oi.product_id = products.id
         )
         WHERE id IN (
           SELECT product_id FROM order_items
           WHERE order_id = ? AND product_id IS NOT NULL
         )`,
      ).run(orderId, orderId);
    }

    transaction
      .prepare(
        `UPDATE orders
         SET status = ?,
             payment_status = CASE WHEN ? = 'CANCELLED' THEN 'REFUNDED' ELSE payment_status END,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(status, status, new Date().toISOString(), orderId);
    recordAuditEvent(
      {
        actorUserId,
        action: "order.status.updated",
        entityType: "order",
        entityId: orderId,
        metadata: { previousStatus: row.status, status },
      },
      transaction,
    );
    return true;
  }, db);
}

export class OrderStatusTransitionError extends Error {
  readonly status = 409;
}

function mapOrderSummary(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userId: (row.user_id as string | null) ?? null,
    customerName: (row.customer_name as string | null) ?? null,
    email: row.email as string,
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    currency: row.currency as string,
    subtotalCents: row.subtotal_cents as number,
    shippingCents: row.shipping_cents as number,
    taxCents: row.tax_cents as number,
    totalCents: row.total_cents as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
