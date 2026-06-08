import { PageHeader } from "@/components/admin/admin-ui";
import { ProductStudio } from "@/components/admin/product-studio";

export default async function EditAdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div>
      <PageHeader
        description="Refine localized copy, structured product details, imagery, pricing, and editorial approval."
        eyebrow={`Studio / Catalog / ${id}`}
        title="Refine the piece."
      />
      <ProductStudio productId={id} />
    </div>
  );
}
