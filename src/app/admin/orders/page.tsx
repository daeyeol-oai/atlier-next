import { PageHeader } from "@/components/admin/admin-ui";
import { OrdersTable } from "@/components/admin/admin-collections";
import { toAdminOrder } from "@/components/admin/admin-adapters";
import { listOrders } from "@/lib/db/admin";

export default function AdminOrdersPage() {
  const orders = listOrders({ limit: 200 }).map(toAdminOrder);
  return <div><PageHeader description="Review mock payments, fulfillment, and client order details. No live payment processor is connected." eyebrow="Studio / Commerce" title="Orders in motion." /><OrdersTable initialOrders={orders} /></div>;
}
