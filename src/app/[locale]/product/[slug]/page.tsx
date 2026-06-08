import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductActions } from "@/components/store/product-actions";
import { ProductCard } from "@/components/store/product-card";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, normalizeStoreLocale, storePath } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import {
  getStorefrontProductBySlug,
  getStorefrontProducts,
} from "@/lib/store/repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: value, slug } = await params;
  const locale = normalizeStoreLocale(value);
  const product = getStorefrontProductBySlug(slug, locale);
  const metadata = getStorePageMetadata(locale, "product", `/product/${slug}`);
  return product
    ? { ...metadata, title: product.name, description: product.description }
    : metadata;
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: value, slug } = await params;
  const locale = normalizeStoreLocale(value);
  const copy = storeCopy[locale];
  const product = getStorefrontProductBySlug(slug, locale);
  if (!product) notFound();
  const products = getStorefrontProducts(locale);
  const related = products
    .filter((item) => item.id !== product.id)
    .slice(0, 3);
  const gallery = (product.gallery.length ? product.gallery : [product.image]).map(
    (src, index) => ({
      src,
      alt:
        products.find((candidate) => candidate.image === src)?.imageAlt ??
        (index === 0 ? product.imageAlt : ""),
    }),
  );

  return (
    <main className="qm-product-page">
      <nav className="qm-breadcrumb" aria-label={copy.breadcrumb}>
        <Link href={storePath(locale, "/shop")}>{copy.footerShop}</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>
      <div className="qm-product-layout">
        <div className="qm-product-gallery">
          {gallery.map((image, index) => (
            <div
              className={index === 0 ? "qm-product-main-image" : "qm-product-detail-image"}
              key={`${image.src}-${index}`}
            >
              <Image
                alt={image.alt}
                fill
                priority={index === 0}
                sizes={index === 0 ? "(max-width: 820px) 100vw, 62vw" : "(max-width: 820px) 100vw, 42vw"}
                src={image.src}
              />
            </div>
          ))}
        </div>
        <aside className="qm-product-info">
          <p className="qm-kicker">{product.subtitle}</p>
          <h1>{product.name}</h1>
          <p className="qm-product-info-price">
            {formatPrice(product.priceCents, locale)}
          </p>
          <p className="qm-product-description">{product.description}</p>
          <ProductActions locale={locale} product={product} />
          <dl className="qm-product-specs">
            <div>
              <dt>{copy.material}</dt>
              <dd>{product.material.join(" · ")}</dd>
            </div>
            <div>
              <dt>{copy.dimensions}</dt>
              <dd>{product.dimensions}</dd>
            </div>
            <div>
              <dt>{copy.leadTime}</dt>
              <dd>{product.leadTime}</dd>
            </div>
            <div>
              <dt>{copy.inStock}</dt>
              <dd>{product.stock}</dd>
            </div>
          </dl>
          <div className="qm-product-story">
            <p>{product.story}</p>
            <small>{copy.productNote}</small>
          </div>
        </aside>
      </div>
      <section className="qm-related-products">
        <div className="qm-section-heading compact">
          <p className="qm-kicker">03 · {copy.shopKicker}</p>
          <h2>{copy.featureTitle}</h2>
        </div>
        <div className="qm-product-grid">
          {related.map((item) => (
            <ProductCard key={item.id} locale={locale} product={item} />
          ))}
        </div>
      </section>
    </main>
  );
}
