import { ProductList } from "@/components/admin/product-list";
import { PageHeader, PrimaryLink } from "@/components/admin/admin-ui";
import { toAdminProduct } from "@/components/admin/admin-adapters";
import { listProducts } from "@/lib/db/products";

export default function AdminProductsPage() {
  const products = listProducts({ limit: 200 }).map(toAdminProduct);
  return (
    <div>
      <PageHeader
        action={<PrimaryLink href="/admin/products/new">Develop a product</PrimaryLink>}
        description="Every piece, its localized story, stock position, and editorial readiness in one working collection."
        eyebrow="Studio / Catalog"
        title="Products, composed."
      />
      <ProductList initialProducts={products} />
    </div>
  );
}
