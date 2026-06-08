import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { EditorialRail } from "@/components/store/editorial-rail";
import { ProductCard } from "@/components/store/product-card";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, normalizeStoreLocale, storePath } from "@/lib/store/locale";
import { getStorefrontProducts } from "@/lib/store/repository";

export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const copy = storeCopy[locale];
  const products = getStorefrontProducts(locale);
  const table =
    products.find((product) => product.slug === "disc-dining-table") ?? products[0];
  const sofa =
    products.find((product) => product.slug === "kiso-linen-sofa") ??
    products[1] ??
    table;
  const chair =
    products.find((product) => product.slug === "hida-cord-chair") ??
    products[2] ??
    sofa;

  return (
    <main className="qm-home">
      <EditorialRail locale={locale} />
      <section className="qm-home-hero">
        <div className="qm-hero-copy qm-reveal qm-reveal-1">
          <p className="qm-kicker">{copy.heroKicker}</p>
          <h1>{copy.heroTitle}</h1>
          <div className="qm-short-rule" />
          <p className="qm-hero-body">{copy.heroBody}</p>
          <Link className="qm-text-link" href={storePath(locale, "/shop")}>
            {copy.exploreNew} <ArrowRight aria-hidden="true" size={14} weight="light" />
          </Link>
        </div>
        {table ? (
          <Link
            className="qm-hero-image qm-reveal qm-reveal-2"
            href={storePath(locale, `/product/${table.slug}`)}
          >
            <Image
              alt={table.imageAlt}
              fill
              priority
              sizes="(max-width: 780px) 100vw, 62vw"
              src={table.image}
            />
            <span className="qm-image-caption">
              <strong>{copy.featuredTable}</strong>
              <span>{table.subtitle}</span>
              <span>{formatPrice(table.priceCents, locale)}</span>
            </span>
          </Link>
        ) : (
          <div className="qm-hero-image qm-reveal qm-reveal-2">
            <Image
              alt=""
              fill
              priority
              sizes="(max-width: 780px) 100vw, 62vw"
              src="/images/quiet-monograph-dining-hero.png"
            />
          </div>
        )}
      </section>

      {sofa && chair ? (
        <section className="qm-editorial-mosaic" aria-label={copy.featureTitle}>
          <Link
            className="qm-mosaic-image qm-mosaic-sofa qm-reveal qm-reveal-3"
            href={storePath(locale, `/product/${sofa.slug}`)}
          >
            <Image
              alt={sofa.imageAlt}
              fill
              sizes="(max-width: 780px) 100vw, 33vw"
              src={sofa.image}
            />
            <span className="qm-image-caption">
              <strong>{sofa.name}</strong>
              <span>{sofa.subtitle}</span>
              <span>{formatPrice(sofa.priceCents, locale)}</span>
            </span>
          </Link>
          <div className="qm-mosaic-story qm-reveal qm-reveal-4">
            <p className="qm-kicker">{copy.notesKicker}</p>
            <h2>{copy.featureTitle}</h2>
            <div className="qm-short-rule" />
            <p>{copy.featureBody}</p>
            <Link className="qm-text-link" href={storePath(locale, "/journal")}>
              {copy.readJournal}{" "}
              <ArrowRight aria-hidden="true" size={14} weight="light" />
            </Link>
          </div>
          <Link
            className="qm-mosaic-image qm-mosaic-chair qm-reveal qm-reveal-5"
            href={storePath(locale, `/product/${chair.slug}`)}
          >
            <Image
              alt={chair.imageAlt}
              fill
              sizes="(max-width: 780px) 100vw, 33vw"
              src={chair.image}
            />
            <span className="qm-image-caption">
              <strong>{chair.name}</strong>
              <span>{chair.subtitle}</span>
              <span>{formatPrice(chair.priceCents, locale)}</span>
            </span>
          </Link>
        </section>
      ) : null}

      <section className="qm-service-strip" aria-label={copy.servicePromises}>
        <article>
          <span>01</span>
          <div>
            <strong>{copy.complimentaryShipping}</strong>
            <p>{copy.complimentaryShippingBody}</p>
          </div>
        </article>
        <article>
          <span>02</span>
          <div>
            <strong>{copy.returns}</strong>
            <p>{copy.returnsBody}</p>
          </div>
        </article>
        <article>
          <span>03</span>
          <div>
            <strong>{copy.madeToLast}</strong>
            <p>{copy.madeToLastBody}</p>
          </div>
        </article>
      </section>

      <section className="qm-home-collection">
        <div className="qm-section-heading">
          <p className="qm-kicker">{copy.shopKicker}</p>
          <h2>{copy.shopTitle}</h2>
          <p>{copy.shopBody}</p>
        </div>
        <div className="qm-product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} locale={locale} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}
