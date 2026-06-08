import type { OrderStatus } from "@/lib/db/types";

export type ProductStatus = "Published" | "Review" | "Draft" | "Archived";
export const adminFulfillmentStatuses = [
  "Unfulfilled",
  "Processing",
  "Delivered",
  "Cancelled",
] as const;
export type AdminFulfillmentStatus = (typeof adminFulfillmentStatuses)[number];
export const adminFulfillmentOrderStatus = {
  Unfulfilled: "PLACED",
  Processing: "PROCESSING",
  Delivered: "FULFILLED",
  Cancelled: "CANCELLED",
} satisfies Record<AdminFulfillmentStatus, OrderStatus>;
export const adminOrderStatusFulfillment = {
  PLACED: "Unfulfilled",
  PROCESSING: "Processing",
  FULFILLED: "Delivered",
  CANCELLED: "Cancelled",
} satisfies Record<OrderStatus, AdminFulfillmentStatus>;

export interface AdminProduct {
  recordId: string;
  id: string;
  name: string;
  category: string;
  material: string;
  price: number;
  stock: number;
  status: ProductStatus;
  image: string;
  updatedAt: string;
}

export interface AdminOrder {
  recordId: string;
  id: string;
  customer: string;
  total: number;
  status: string;
  fulfillment: AdminFulfillmentStatus;
  date: string;
  userId?: string | null;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  orders: number;
  spent: number;
  locale: string;
  joined: string;
  status: string;
  role: "ADMIN" | "CUSTOMER";
}

export interface AdminAuditEvent {
  id: string;
  actor: string;
  action: string;
  subject: string;
  area: string;
  time: string;
  status: string;
}

export const adminProducts: AdminProduct[] = [
  {
    recordId: "prd_disc_table",
    id: "ATL-DISC-TABLE",
    name: "Disc Dining Table",
    category: "Tables",
    material: "Solid oak",
    price: 2650,
    stock: 8,
    status: "Published",
    image: "/images/products/dining-table.png",
    updatedAt: "Jun 08, 2026",
  },
  {
    recordId: "prd_kiso_sofa",
    id: "ATL-KISO-SOFA",
    name: "Kiso Sofa",
    category: "Seating",
    material: "Linen, oak",
    price: 2900,
    stock: 5,
    status: "Published",
    image: "/images/products/kiso-sofa.png",
    updatedAt: "Jun 08, 2026",
  },
  {
    recordId: "prd_hida_chair",
    id: "ATL-HIDA-CHAIR",
    name: "Hida Chair",
    category: "Seating",
    material: "Paper cord, oak",
    price: 670,
    stock: 14,
    status: "Review",
    image: "/images/products/hida-chair.png",
    updatedAt: "Jun 08, 2026",
  },
  {
    recordId: "prd_minna_daybed",
    id: "ATL-MINNA-DAYBED",
    name: "Minna Daybed",
    category: "Seating",
    material: "Linen, oak",
    price: 1840,
    stock: 3,
    status: "Draft",
    image: "/images/products/mori-daybed.png",
    updatedAt: "Jun 07, 2026",
  },
  {
    recordId: "prd_tono_sideboard",
    id: "ATL-TONO-SIDEBOARD",
    name: "Tono Sideboard",
    category: "Storage",
    material: "Smoked oak",
    price: 3480,
    stock: 2,
    status: "Published",
    image: "/images/products/noma-sideboard.png",
    updatedAt: "Jun 06, 2026",
  },
  {
    recordId: "prd_akari_lamp",
    id: "ATL-AKARI-LAMP",
    name: "Akari Washi Lamp",
    category: "Lighting",
    material: "Washi, bronze",
    price: 980,
    stock: 0,
    status: "Archived",
    image: "/images/products/awa-lamp.png",
    updatedAt: "Jun 02, 2026",
  },
];

export const adminOrders: AdminOrder[] = [
  { recordId: "ord_1048", id: "ATL-1048", customer: "Eleanor Park", total: 3320, status: "Paid", fulfillment: "Processing", date: "Jun 08, 2026" },
  { recordId: "ord_1047", id: "ATL-1047", customer: "Min-jun Lee", total: 2900, status: "Paid", fulfillment: "Processing", date: "Jun 08, 2026" },
  { recordId: "ord_1046", id: "ATL-1046", customer: "Lin Yu", total: 1650, status: "Pending", fulfillment: "Unfulfilled", date: "Jun 07, 2026" },
  { recordId: "ord_1045", id: "ATL-1045", customer: "Camille Moreau", total: 5590, status: "Paid", fulfillment: "Processing", date: "Jun 07, 2026" },
  { recordId: "ord_1044", id: "ATL-1044", customer: "Noah Williams", total: 980, status: "Paid", fulfillment: "Delivered", date: "Jun 06, 2026" },
];

export const adminCustomers: AdminCustomer[] = [
  { id: "USR-204", name: "Eleanor Park", email: "eleanor@example.com", orders: 3, spent: 7280, locale: "EN", joined: "May 22, 2026", status: "Active", role: "CUSTOMER" },
  { id: "USR-203", name: "Min-jun Lee", email: "minjun@example.com", orders: 2, spent: 4540, locale: "KO", joined: "May 18, 2026", status: "Active", role: "CUSTOMER" },
  { id: "USR-202", name: "Lin Yu", email: "linyu@example.com", orders: 1, spent: 1650, locale: "ZH", joined: "May 12, 2026", status: "Active", role: "CUSTOMER" },
  { id: "USR-201", name: "Camille Moreau", email: "camille@example.com", orders: 4, spent: 9890, locale: "EN", joined: "Apr 28, 2026", status: "Active", role: "CUSTOMER" },
  { id: "USR-200", name: "Noah Williams", email: "noah@example.com", orders: 1, spent: 980, locale: "EN", joined: "Apr 17, 2026", status: "Archived", role: "CUSTOMER" },
];

export const auditEvents: AdminAuditEvent[] = [
  { id: "AUD-892", actor: "Atlier Director", action: "Published product", subject: "Noma Sideboard", area: "Catalog", time: "12 minutes ago", status: "Complete" },
  { id: "AUD-891", actor: "AI Product Studio", action: "Generated localized copy", subject: "Hida Chair", area: "OpenAI", time: "34 minutes ago", status: "Complete" },
  { id: "AUD-890", actor: "Atlier Director", action: "Approved imagery", subject: "Hida Chair", area: "Catalog", time: "41 minutes ago", status: "Approved" },
  { id: "AUD-889", actor: "GitHub Triage", action: "Expanded issue specification", subject: "#18 Mobile material comparison", area: "Improvement", time: "2 hours ago", status: "Complete" },
  { id: "AUD-888", actor: "Atlier Director", action: "Updated fulfillment status", subject: "Order ATL-1045", area: "Orders", time: "3 hours ago", status: "Complete" },
  { id: "AUD-887", actor: "System", action: "Realtime session completed", subject: "Conversation CNV-443", area: "Assistant", time: "5 hours ago", status: "Complete" },
];

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}
