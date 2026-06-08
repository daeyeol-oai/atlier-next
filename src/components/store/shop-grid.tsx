"use client";

import { useMemo, useState } from "react";
import { storeCopy } from "@/lib/store/copy";
import type {
  LocalizedProduct,
  ProductCategory,
  StoreLocale,
} from "@/lib/store/types";
import { ProductCard } from "./product-card";

type CategoryFilter = ProductCategory | "all";
type SortOption = "featured" | "price-asc" | "price-desc";

export function ShopGrid({
  products,
  locale,
  initialCategory = "all",
  initialQuery = "",
}: {
  products: LocalizedProduct[];
  locale: StoreLocale;
  initialCategory?: CategoryFilter;
  initialQuery?: string;
}) {
  const copy = storeCopy[locale];
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [sort, setSort] = useState<SortOption>("featured");
  const [query, setQuery] = useState(initialQuery);

  const categories: Array<[CategoryFilter, string]> = [
    ["all", copy.categoryAll],
    ["seating", copy.categorySeating],
    ["tables", copy.categoryTables],
    ["storage", copy.categoryStorage],
    ["lighting", copy.categoryLighting],
    ["objects", copy.categoryObjects],
  ];

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = products.filter((product) => {
      const matchesCategory = category === "all" || product.category === category;
      const matchesQuery =
        !normalizedQuery ||
        [product.name, product.subtitle, product.description, ...product.material]
          .join(" ")
          .toLocaleLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });

    return filtered.toSorted((a, b) => {
      if (sort === "price-asc") return a.priceCents - b.priceCents;
      if (sort === "price-desc") return b.priceCents - a.priceCents;
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }, [category, products, query, sort]);

  return (
    <section className="qm-shop-browser" aria-labelledby="shop-products-title">
      <h2 className="sr-only" id="shop-products-title">
        {copy.productsLabel}
      </h2>
      <div className="qm-shop-toolbar">
        <div className="qm-filter-group" aria-label={copy.filter}>
          {categories.map(([value, label]) => (
            <button
              aria-pressed={category === value}
              className={category === value ? "is-active" : undefined}
              key={value}
              onClick={() => {
                setCategory(value);
                window.dispatchEvent(
                  new CustomEvent("atelier:commerce", {
                    detail: { action: "catalog.filter", category: value },
                  }),
                );
              }}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="qm-shop-controls">
          <label>
            <span className="sr-only">{copy.search}</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`${copy.search}…`}
              type="search"
              value={query}
            />
          </label>
          <label>
            <span className="sr-only">{copy.sort}</span>
            <select
              onChange={(event) => setSort(event.target.value as SortOption)}
              value={sort}
            >
              <option value="featured">{copy.sortFeatured}</option>
              <option value="price-asc">{copy.sortPriceLow}</option>
              <option value="price-desc">{copy.sortPriceHigh}</option>
            </select>
          </label>
        </div>
      </div>
      <p className="qm-result-count">
        {visibleProducts.length} {copy.results}
      </p>
      <div className="qm-product-grid">
        {visibleProducts.map((product, index) => (
          <ProductCard
            key={product.id}
            locale={locale}
            priority={index < 3}
            product={product}
          />
        ))}
      </div>
    </section>
  );
}
