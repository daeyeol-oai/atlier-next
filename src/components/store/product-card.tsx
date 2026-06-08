"use client";

import Image from "next/image";
import Link from "next/link";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, storePath } from "@/lib/store/locale";
import type { LocalizedProduct, StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export function ProductCard({
  product,
  locale,
  priority = false,
  imageClassName = "",
}: {
  product: LocalizedProduct;
  locale: StoreLocale;
  priority?: boolean;
  imageClassName?: string;
}) {
  const copy = storeCopy[locale];
  const { wishlist, toggleWishlist } = useCommerce();
  const saved = wishlist.includes(product.id);

  return (
    <article className="qm-product-card">
      <Link
        className={`qm-product-card-image ${imageClassName}`}
        href={storePath(locale, `/product/${product.slug}`)}
      >
        <Image
          alt={product.imageAlt}
          fill
          priority={priority}
          sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 34vw"
          src={product.image}
        />
        <span className="qm-image-index" aria-hidden="true">
          {product.category.slice(0, 2).toUpperCase()} · {product.id.slice(-2)}
        </span>
      </Link>
      <div className="qm-product-card-caption">
        <Link href={storePath(locale, `/product/${product.slug}`)}>
          <span className="qm-product-name">{product.name}</span>
          <span className="qm-product-material">{product.subtitle}</span>
          <span className="qm-product-price">
            {formatPrice(product.priceCents, locale)}
          </span>
        </Link>
        <button
          aria-label={`${saved ? copy.saved : copy.save}: ${product.name}`}
          className={saved ? "is-saved" : undefined}
          onClick={() => toggleWishlist(product.id)}
          type="button"
        >
          {saved ? copy.saved : copy.save}
        </button>
      </div>
    </article>
  );
}
