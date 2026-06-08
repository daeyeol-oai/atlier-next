import { PageHeader } from "@/components/admin/admin-ui";
import { CustomersTable } from "@/components/admin/admin-collections";
import { toAdminCustomers, toAdminOrder } from "@/components/admin/admin-adapters";
import { listOrders } from "@/lib/db/admin";
import { listUsers } from "@/lib/db/users";

export default function AdminCustomersPage() {
  const orders = listOrders({ limit: 500 }).map(toAdminOrder);
  const customers = toAdminCustomers(listUsers({ limit: 200 }), orders);
  return <div><PageHeader description="Understand registered clients, preferred languages, order history, and lifetime relationship with the studio." eyebrow="Studio / Clients" title="People, not profiles." /><CustomersTable initialCustomers={customers} /></div>;
}
