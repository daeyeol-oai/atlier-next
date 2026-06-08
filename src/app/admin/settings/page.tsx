import { AdminSettings } from "@/components/admin/admin-settings";
import { PageHeader } from "@/components/admin/admin-ui";
import { hasOpenAIKey } from "@/lib/ai/openai";
import { hasGitHubCredentials } from "@/lib/github/config";

export default function AdminSettingsPage() {
  const configuredMockPayment = process.env.ENABLE_MOCK_PAYMENT?.trim().toLowerCase();
  const mockPayment =
    process.env.NODE_ENV === "production"
      ? configuredMockPayment === "true"
      : configuredMockPayment !== "false";
  return (
    <div>
      <PageHeader
        description="Review AI capabilities, automation, language policy, and operational readiness without exposing secrets in the browser."
        eyebrow="Studio / Configuration"
        title="Settings, with intent."
      />
      <AdminSettings
        readiness={{
          openai: hasOpenAIKey(),
          github: hasGitHubCredentials(),
          mockPayment,
        }}
      />
    </div>
  );
}
