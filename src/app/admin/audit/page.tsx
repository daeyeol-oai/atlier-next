import { AuditTable } from "@/components/admin/admin-collections";
import { PageHeader } from "@/components/admin/admin-ui";
import { toAdminAuditEvent } from "@/components/admin/admin-adapters";
import { listAuditEvents } from "@/lib/db/admin";

export default function AdminAuditPage() {
  const events = listAuditEvents({ limit: 500 }).map(toAdminAuditEvent);
  return <div><PageHeader description="A chronological record of administrator actions, AI generation, assistant activity, and automated GitHub triage." eyebrow="Studio / Governance" title="Every change, accounted for." /><AuditTable initialEvents={events} /></div>;
}
