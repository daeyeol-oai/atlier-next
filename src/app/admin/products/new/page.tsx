import { PageHeader } from "@/components/admin/admin-ui";
import { ProductStudio } from "@/components/admin/product-studio";

export default function NewAdminProductPage() {
  return (
    <div>
      <PageHeader
        description="Develop a complete multilingual product draft with AI, then refine and verify every detail before it enters the collection."
        eyebrow="Studio / AI product development"
        title="Make the next piece considered."
      />
      <ProductStudio />
    </div>
  );
}
