import type { OrderStatus, PaymentStatus, ProductRecord, SessionUser } from "@/lib/db/types";
import {
  adminOrderStatusFulfillment,
  type AdminAuditEvent,
  type AdminCustomer,
  type AdminOrder,
  type AdminProduct,
} from "./admin-data";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

export function toAdminProduct(product: ProductRecord): AdminProduct {
  return {
    recordId: product.id,
    id: product.sku,
    name: product.name,
    category: titleCase(product.categorySlug ?? "Uncategorized"),
    material: product.materials.join(", ") || "Not specified",
    price: product.priceCents / 100,
    stock: product.stock,
    status:
      product.status === "PUBLISHED"
        ? "Published"
        : product.status === "IN_REVIEW"
          ? "Review"
          : product.status === "ARCHIVED"
            ? "Archived"
            : "Draft",
    image: product.images[0]?.url ?? "/images/products/hida-chair.png",
    updatedAt: formatDate(product.updatedAt),
  };
}

export function toAdminOrder(order: {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string | null;
  email: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalCents: number;
  createdAt: string;
}): AdminOrder {
  return {
    recordId: order.id,
    id: order.orderNumber,
    userId: order.userId,
    customer: order.customerName || order.email,
    total: order.totalCents / 100,
    status: titleCase(order.paymentStatus),
    fulfillment: adminOrderStatusFulfillment[order.status],
    date: formatDate(order.createdAt),
  };
}

export function toAdminCustomers(
  users: Array<SessionUser & { createdAt: string }>,
  commerceSummaries: Array<{ userId: string; orderCount: number; netSpentCents: number }>,
): AdminCustomer[] {
  return users.map((user) => {
    const commerce = commerceSummaries.find((summary) => summary.userId === user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      orders: commerce?.orderCount ?? 0,
      spent: (commerce?.netSpentCents ?? 0) / 100,
      locale: user.locale.toUpperCase(),
      joined: formatDate(user.createdAt),
      status: user.role === "ADMIN" ? "Administrator" : "Active",
      role: user.role,
    };
  });
}

export function toAdminAuditEvent(event: {
  id: string;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}): AdminAuditEvent {
  return {
    id: event.id,
    actor: event.actorName || event.actorEmail || "System",
    action: event.action.split(".").map(titleCase).join(" "),
    subject: event.entityId || "System event",
    area: titleCase(event.entityType),
    time: formatDate(event.createdAt),
    status: "Complete",
  };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function titleCase(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
}
