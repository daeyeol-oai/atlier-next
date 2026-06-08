import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { normalizeStoreLocale, storePath } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import type { StoreLocale } from "@/lib/store/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "journal",
  );
}

const journalCopy: Record<
  StoreLocale,
  {
    kicker: string;
    title: string;
    body: string;
    read: string;
    articles: Array<{ title: string; excerpt: string; label: string; slug: string; image: string }>;
  }
> = {
  en: {
    kicker: "ATLIER Journal · Volume 01",
    title: "Notes on living with less.",
    body: "Conversations about material, proportion and the quiet work of making a room feel complete.",
    read: "View the piece",
    articles: [
      {
        label: "Essay · 7 min",
        title: "The room around the sofa",
        excerpt: "Why negative space matters as much as the object, and how a low profile changes a room's horizon.",
        slug: "kiso-linen-sofa",
        image: "/images/quiet-monograph-sofa.png",
      },
      {
        label: "Material study · 5 min",
        title: "Oak that records time",
        excerpt: "A practical guide to natural oil, everyday patina and repairing rather than replacing solid timber.",
        slug: "minna-oak-daybed",
        image: "/images/quiet-monograph-oak-daybed.png",
      },
      {
        label: "Light notes · 4 min",
        title: "A softer kind of illumination",
        excerpt: "Washi, shadow and the case for several low lights instead of one bright centrepiece.",
        slug: "akari-washi-floor-lamp",
        image: "/images/quiet-monograph-washi-floor-lamp.png",
      },
    ],
  },
  ko: {
    kicker: "ATLIER 저널 · 볼륨 01",
    title: "적게 두고 살아가는 기록.",
    body: "소재와 비례, 그리고 공간을 온전하게 만드는 조용한 과정에 관한 이야기입니다.",
    read: "제품 보기",
    articles: [
      {
        label: "에세이 · 7분",
        title: "소파를 둘러싼 여백",
        excerpt: "오브제만큼 여백이 중요한 이유와 낮은 실루엣이 공간의 수평선을 바꾸는 방식을 살펴봅니다.",
        slug: "kiso-linen-sofa",
        image: "/images/quiet-monograph-sofa.png",
      },
      {
        label: "소재 연구 · 5분",
        title: "시간을 기록하는 오크",
        excerpt: "천연 오일, 일상의 파티나, 그리고 원목을 교체하지 않고 수리하는 방법을 안내합니다.",
        slug: "minna-oak-daybed",
        image: "/images/quiet-monograph-oak-daybed.png",
      },
      {
        label: "빛의 기록 · 4분",
        title: "더 부드러운 조명",
        excerpt: "와시와 그림자, 그리고 하나의 강한 빛보다 여러 개의 낮은 빛이 좋은 이유를 이야기합니다.",
        slug: "akari-washi-floor-lamp",
        image: "/images/quiet-monograph-washi-floor-lamp.png",
      },
    ],
  },
  zh: {
    kicker: "ATLIER 杂志 · 第一卷",
    title: "关于少一点生活的笔记。",
    body: "讨论材质、比例，以及让房间趋于完整的安静工作。",
    read: "查看作品",
    articles: [
      {
        label: "随笔 · 7 分钟",
        title: "沙发周围的留白",
        excerpt: "留白为何与器物同样重要，以及低矮轮廓如何改变房间的水平线。",
        slug: "kiso-linen-sofa",
        image: "/images/quiet-monograph-sofa.png",
      },
      {
        label: "材质研究 · 5 分钟",
        title: "记录时间的橡木",
        excerpt: "关于天然木油、日常包浆，以及修复实木而非替换它的实用指南。",
        slug: "minna-oak-daybed",
        image: "/images/quiet-monograph-oak-daybed.png",
      },
      {
        label: "光线笔记 · 4 分钟",
        title: "更柔和的照明",
        excerpt: "和纸、阴影，以及用几盏低光取代一盏明亮主灯的理由。",
        slug: "akari-washi-floor-lamp",
        image: "/images/quiet-monograph-washi-floor-lamp.png",
      },
    ],
  },
};

export default async function JournalPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const copy = journalCopy[locale];

  return (
    <main className="qm-inner-page qm-journal-page">
      <header className="qm-journal-intro">
        <p className="qm-kicker">{copy.kicker}</p>
        <h1>{copy.title}</h1>
        <p>{copy.body}</p>
      </header>
      <section className="qm-journal-grid" aria-label={copy.title}>
        {copy.articles.map((article, index) => (
          <article className={index === 0 ? "qm-journal-feature" : ""} key={article.slug}>
            <Link
              aria-label={`${copy.read}: ${article.title}`}
              className="qm-journal-image"
              href={storePath(locale, `/product/${article.slug}`)}
            >
              <Image
                alt=""
                fill
                priority={index === 0}
                sizes={index === 0 ? "(max-width: 800px) 100vw, 58vw" : "40vw"}
                src={article.image}
              />
            </Link>
            <div className="qm-journal-copy">
              <p className="qm-kicker">{article.label}</p>
              <h2>{article.title}</h2>
              <p>{article.excerpt}</p>
              <Link className="qm-text-link" href={storePath(locale, `/product/${article.slug}`)}>
                {copy.read} <ArrowRight aria-hidden="true" size={14} weight="light" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
