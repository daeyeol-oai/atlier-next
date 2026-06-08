import { PageHeader } from "@/components/admin/admin-ui";
import { CustomersTable } from "@/components/admin/admin-collections";
import { toAdminCustomers } from "@/components/admin/admin-adapters";
import { listCustomerCommerceSummaries } from "@/lib/db/admin";
import { listUsers } from "@/lib/db/users";

export default function AdminCustomersPage() {
  const commerceSummaries = listCustomerCommerceSummaries();
  const customers = toAdminCustomers(listUsers({ limit: 200 }), commerceSummaries);
  return <div><PageHeader description="Understand registered clients, preferred languages, order history, and lifetime relationship with the studio." eyebrow="Studio / Clients" title="People, not profiles." /><CustomersTable initialCustomers={customers} /></div>;
}
