import { ImprovementStudio } from "@/components/admin/improvement-studio";
import { PageHeader } from "@/components/admin/admin-ui";

export default function AdminImprovementsPage() {
  return <div><PageHeader description="Describe what should change in plain language. The studio turns it into a structured GitHub issue and an implementation-ready specification." eyebrow="Studio / Product development" title="Improve the storefront." /><ImprovementStudio /></div>;
}
