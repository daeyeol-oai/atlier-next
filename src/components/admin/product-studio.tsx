"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  adminProductCategories,
  adminProductCategoryFromSlug,
  type AdminProductCategory,
} from "@/lib/catalog/admin-product";
import { AdminIcon } from "./icons";
import { StatusPill } from "./admin-ui";
import { adminProducts } from "./admin-data";

type Locale = "en" | "ko" | "zh";
type StudioPhase = "brief" | "draft" | "review" | "published" | "archived";
type ImageView = "hero" | "detail" | "lifestyle";
type ProductStatus = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED";

interface LocalizedProductCopy {
  name: string;
  shortDescription: string;
  description: string;
  story: string;
  material: string;
  finish: string;
  dimensions: string;
  leadTime: string;
  care: string;
}

interface ProductDraft {
  sku: string;
  category: AdminProductCategory;
  material: string;
  finish: string;
  dimensions: string;
  price: number;
  stock: number;
  leadTimeWeeks: number;
  translations: Record<Locale, LocalizedProductCopy>;
  images: string[];
}

const localeLabels: Record<Locale, string> = {
  en: "English",
  ko: "한국어",
  zh: "简体中文",
};

const reviewItems = [
  { id: "accuracy", title: "Product details verified", detail: "Materials, dimensions, construction, and care claims are accurate." },
  { id: "localization", title: "Localized copy reviewed", detail: "English, Korean, and Simplified Chinese read naturally." },
  { id: "images", title: "Images approved", detail: "Imagery represents the piece clearly and contains no unsupported claims." },
  { id: "pricing", title: "Price and inventory confirmed", detail: "Price, lead time, and available quantity are ready for sale." },
] as const;

type ReviewId = (typeof reviewItems)[number]["id"];

function draftFromPrompt(prompt: string, productId?: string): ProductDraft {
  const source = productId
    ? adminProducts.find((product) => product.recordId === productId || product.id === productId)
    : undefined;
  const seedName = source?.name ?? "Sora Lounge Chair";
  const sourceMaterial = source?.material ?? "Solid white oak, woven linen";
  const promptDetail = prompt.trim() || "A low lounge chair with softly rounded oak rails and a hand-woven linen seat.";

  return {
    sku: source?.id ?? "ATL-007",
    category: adminProductCategoryFromSlug(source?.category ?? "Seating"),
    material: sourceMaterial,
    finish: "Natural oil",
    dimensions: "W 72 × D 78 × H 69 cm",
    price: source?.price ?? 1480,
    stock: source?.stock ?? 6,
    leadTimeWeeks: 4,
    images: source ? [source.image] : [
      "/images/products/hida-chair.png",
      "/images/products/mori-daybed.png",
      "/images/products/kiso-sofa.png",
    ],
    translations: {
      en: {
        name: seedName,
        shortDescription: "A grounded oak chair shaped for slow, everyday comfort.",
        description: `${promptDetail} Built in solid oak with eased edges and a generous woven seat, the form feels present without excess.`,
        story: "Made in small batches, each chair is finished by hand to preserve the open grain and quiet variation of the timber.",
        material: sourceMaterial,
        finish: "Natural oil",
        dimensions: "W 72 × D 78 × H 69 cm",
        leadTime: "Made to order · 4 weeks",
        care: "Dust with a dry, soft cloth and avoid prolonged direct sunlight and moisture.",
      },
      ko: {
        name: source?.name ?? "소라 라운지 체어",
        shortDescription: "천천히 머무는 일상을 위해 완성한 낮은 오크 체어입니다.",
        description: "부드럽게 다듬은 솔리드 오크 프레임과 넉넉한 직조 리넨 시트가 편안한 균형을 이룹니다. 과하지 않은 형태로 공간에 자연스럽게 머뭅니다.",
        story: "목재의 열린 결감과 자연스러운 변화를 살리기 위해 소량 제작 후 하나씩 손으로 마감합니다.",
        material: "솔리드 오크, 천연 리넨 직조",
        finish: "내추럴 오일",
        dimensions: "너비 72 × 깊이 78 × 높이 69 cm",
        leadTime: "주문 제작 · 4주",
        care: "부드러운 마른 천으로 먼지를 닦고 장시간 직사광선과 습기를 피하세요.",
      },
      zh: {
        name: source?.name ?? "Sora 休闲椅",
        shortDescription: "以沉稳橡木形态，承托从容舒适的日常片刻。",
        description: "柔和圆润的实心橡木框架搭配宽适织纹亚麻座面，简洁克制的轮廓为空间带来恰到好处的存在感。",
        story: "每把座椅均以小批量制作并由手工完成表面处理，保留木材开放纹理与自然变化。",
        material: "实心橡木、天然亚麻织面",
        finish: "天然木蜡油",
        dimensions: "宽 72 × 深 78 × 高 69 cm",
        leadTime: "按单制作 · 4 周",
        care: "使用柔软干布除尘，并避免长时间阳光直射与潮湿环境。",
      },
    },
  };
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  min,
  disabled = false,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: "text" | "number";
  min?: number;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">{label}</span>
      <input
        className="h-11 w-full border-b border-[#aaa69c] bg-transparent px-0 text-sm outline-none transition-colors focus:border-[#777342]"
        disabled={disabled}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows = 4,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">{label}</span>
      <textarea
        className="w-full resize-y border border-[#bdb9af] bg-[#f3f0e9] px-4 py-3 text-sm leading-6 outline-none transition-colors focus:border-[#777342]"
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        value={value}
      />
    </label>
  );
}

export function ProductStudio({ productId }: { productId?: string }) {
  const initial = useMemo(() => draftFromPrompt("", productId), [productId]);
  const [phase, setPhase] = useState<StudioPhase>(productId ? "draft" : "brief");
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<ProductDraft>(initial);
  const [locale, setLocale] = useState<Locale>("en");
  const [generating, setGenerating] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageView, setImageView] = useState<ImageView>("hero");
  const [imagePrompt, setImagePrompt] = useState(
    "A complete product view in a quiet cream interior, showing the true material texture and construction with soft northern daylight.",
  );
  const [saving, setSaving] = useState(false);
  const [persistedId, setPersistedId] = useState<string | undefined>();
  const [productStatus, setProductStatus] = useState<ProductStatus | undefined>();
  const [dirty, setDirty] = useState(false);
  const [generationJobIds, setGenerationJobIds] = useState<string[]>([]);
  const [loadingProduct, setLoadingProduct] = useState(Boolean(productId));
  const [productLoadError, setProductLoadError] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState<Record<ReviewId, boolean>>({
    accuracy: false,
    localization: false,
    images: false,
    pricing: false,
  });
  const [notice, setNotice] = useState<string | null>(null);

  const reviewComplete = Object.values(reviewed).every(Boolean);
  const copy = draft.translations[locale];
  const isArchived = phase === "archived";

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    fetch(`/api/admin/products/${productId}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as {
          product?: {
            id: string;
            sku: string;
            categorySlug: string | null;
            priceCents: number;
            stock: number;
            dimensions: Record<string, string | number> | null;
            materials: string[];
            images: Array<{ url: string }>;
            status: ProductStatus;
          };
          translations?: Record<Locale, LocalizedProductCopy>;
          error?: { message?: string };
        };
        if (!response.ok || !payload.product || !payload.translations) {
          throw new Error(payload.error?.message ?? "Product not found.");
        }
        return payload;
      })
      .then((payload) => {
        if (cancelled || !payload.product || !payload.translations) return;
        const product = payload.product;
        const dimensions = product.dimensions ?? {};
        const leadTime = String(dimensions.leadTime ?? "4");
        const loadedDraft: ProductDraft = {
          sku: product.sku,
          category: adminProductCategoryFromSlug(product.categorySlug),
          material: product.materials.join(", "),
          finish: String(dimensions.finish ?? "Natural oil"),
          dimensions: String(dimensions.display ?? "To be confirmed"),
          price: Math.round(product.priceCents / 100),
          stock: product.stock,
          leadTimeWeeks: Number.parseInt(leadTime, 10) || 0,
          translations: payload.translations,
          images: product.images.map((image) => image.url),
        };
        setDraft(loadedDraft);
        setPersistedId(product.id);
        setProductStatus(product.status);
        setDirty(false);
        setImagePrompt(`${loadedDraft.translations.en.name} in ${loadedDraft.material}, ${loadedDraft.finish} finish. Complete product view with honest material texture.`);
        setPhase(
          product.status === "PUBLISHED"
            ? "published"
            : product.status === "ARCHIVED"
              ? "archived"
              : product.status === "IN_REVIEW"
                ? "review"
                : "draft",
        );
        if (product.status === "PUBLISHED") {
          setReviewed({ accuracy: true, localization: true, images: true, pricing: true });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setProductLoadError(error instanceof Error ? error.message : "Product not found.");
      })
      .finally(() => {
        if (!cancelled) setLoadingProduct(false);
      });
    return () => { cancelled = true; };
  }, [productId]);

  async function generateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim()) return;

    setGenerating(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/products/ai-draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const payload = (await response.json()) as {
        draft?: ProductDraft;
        demo?: boolean;
        generationJobId?: string;
        error?: string;
      };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error ?? "AI draft endpoint unavailable");
      }
      setDraft(payload.draft);
      setImagePrompt(
        `${payload.draft.translations.en.name} in ${payload.draft.material}, ${payload.draft.finish} finish. Complete product view in a quiet cream interior with honest material texture.`,
      );
      setPhase("draft");
      setProductStatus(undefined);
      setPersistedId(undefined);
      setDirty(true);
      setGenerationJobIds(payload.generationJobId ? [payload.generationJobId] : []);
      setReviewed({ accuracy: false, localization: false, images: false, pricing: false });
      setNotice(
        payload.demo
          ? "Demo mode is active. This deterministic draft can be reviewed, but connect the OpenAI key before production use."
          : "OpenAI generated the draft. Verify every claim before publishing.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The AI Product Studio is temporarily unavailable.");
    } finally {
      setGenerating(false);
    }
  }

  function updateDraft<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) {
    if (phase === "archived") return;
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "material") {
        next.translations = {
          ...current.translations,
          en: { ...current.translations.en, material: String(value) },
        };
      } else if (key === "finish") {
        next.translations = {
          ...current.translations,
          en: { ...current.translations.en, finish: String(value) },
        };
      } else if (key === "dimensions") {
        next.translations = {
          ...current.translations,
          en: { ...current.translations.en, dimensions: String(value) },
        };
      } else if (key === "leadTimeWeeks") {
        next.translations = {
          ...current.translations,
          en: { ...current.translations.en, leadTime: `Made to order · ${String(value)} weeks` },
        };
      }
      return next;
    });
    const reviewId: ReviewId = ["price", "stock", "leadTimeWeeks"].includes(key)
      ? "pricing"
      : "accuracy";
    markEdited(reviewId);
  }

  function updateTranslation(key: keyof LocalizedProductCopy, value: string) {
    if (phase === "archived") return;
    setDraft((current) => {
      const next: ProductDraft = {
        ...current,
        translations: {
          ...current.translations,
          [locale]: { ...current.translations[locale], [key]: value },
        },
      };
      if (locale === "en" && key === "material") next.material = value;
      if (locale === "en" && key === "finish") next.finish = value;
      if (locale === "en" && key === "dimensions") next.dimensions = value;
      return next;
    });
    markEdited(
      key === "leadTime"
        ? "pricing"
        : ["material", "finish", "dimensions", "care"].includes(key)
          ? "accuracy"
          : "localization",
      "localization",
    );
  }

  function markEdited(...reviewIds: ReviewId[]) {
    setReviewed((current) => {
      const next = { ...current };
      reviewIds.forEach((id) => { next[id] = false; });
      return next;
    });
    setDirty(true);
    if (phase === "published" || phase === "review") setPhase("draft");
    setNotice(
      productStatus === "PUBLISHED"
        ? "This live product has unsaved changes. Saving will remove it from the storefront and require a fresh review."
        : "The changed fields require a fresh editorial check before publishing.",
    );
  }

  async function generateProductImage() {
    if (phase === "archived" || generatingImage || imagePrompt.trim().length < 20) return;
    setGeneratingImage(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/products/ai-image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productName: draft.translations.en.name,
          prompt: imagePrompt,
          view: imageView,
          productId: persistedId,
        }),
      });
      const payload = (await response.json()) as {
        image?: {
          url?: string;
          demo?: boolean;
          model?: string | null;
          provenanceId?: string | null;
          generationJobId?: string | null;
        };
        error?: string | { message?: string };
      };
      if (!response.ok || !payload.image?.url) {
        const message = typeof payload.error === "string" ? payload.error : payload.error?.message;
        throw new Error(message ?? "Product imagery could not be generated.");
      }
      setDraft((current) => ({
        ...current,
        images: [payload.image!.url!, ...current.images.filter((url) => url !== payload.image!.url)],
      }));
      if (payload.image.generationJobId) {
        setGenerationJobIds((current) => [...new Set([...current, payload.image!.generationJobId!])]);
      }
      markEdited("images");
      setNotice(
        payload.image.demo
          ? "Demo imagery selected from the project seed assets. Review it before approval."
          : `New ${imageView} imagery generated with ${payload.image.model ?? "OpenAI"}. Review it before approval.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Product imagery could not be generated.");
    } finally {
      setGeneratingImage(false);
    }
  }

  function setPrimaryImage(index: number) {
    if (phase === "archived") return;
    setDraft((current) => {
      const selected = current.images[index];
      if (!selected) return current;
      return { ...current, images: [selected, ...current.images.filter((_, itemIndex) => itemIndex !== index)] };
    });
    markEdited("images");
  }

  function removeImage(index: number) {
    if (phase === "archived") return;
    setDraft((current) => ({ ...current, images: current.images.filter((_, itemIndex) => itemIndex !== index) }));
    markEdited("images");
  }

  async function persistDraft() {
    if (persistedId && !dirty && generationJobIds.length === 0) {
      return { id: persistedId, status: productStatus ?? "DRAFT" };
    }
    const response = await fetch(
      persistedId ? `/api/admin/products/${persistedId}` : "/api/admin/products",
      {
        method: persistedId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ draft, prompt, generationJobIds }),
      },
    );
    const payload = (await response.json()) as {
      product?: { id?: string; status?: ProductStatus };
      error?: string | { message?: string };
    };
    if (!response.ok || !payload.product?.id) {
      const message = typeof payload.error === "string" ? payload.error : payload.error?.message;
      throw new Error(message ?? "The product draft could not be saved.");
    }
    setPersistedId(payload.product.id);
    const status = payload.product.status ?? "DRAFT";
    setProductStatus(status);
    setPhase(status === "IN_REVIEW" ? "review" : "draft");
    setDirty(false);
    setGenerationJobIds([]);
    return { id: payload.product.id, status };
  }

  async function runWorkflowAction(
    id: string,
    action: "submit-review" | "approve" | "publish" | "archive" | "restore-draft",
  ) {
    const response = await fetch(`/api/admin/products/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        action === "approve"
          ? {
              action,
              checks: reviewed,
              notes: "Approved through the four-part editorial checklist.",
            }
          : { action },
      ),
    });
    const payload = (await response.json()) as {
      product?: { id: string; status: ProductStatus };
      error?: string | { message?: string };
    };
    if (!response.ok) {
      const message = typeof payload.error === "string" ? payload.error : payload.error?.message;
      throw new Error(message ?? "The product workflow could not be updated.");
    }
    if (!payload.product) throw new Error("The product workflow returned no product state.");
    setProductStatus(payload.product.status);
    setPhase(
      payload.product.status === "PUBLISHED"
        ? "published"
        : payload.product.status === "ARCHIVED"
          ? "archived"
          : payload.product.status === "IN_REVIEW"
            ? "review"
            : "draft",
    );
    return payload.product;
  }

  async function saveDraft(submitForReview = false) {
    setNotice(null);
    setSaving(true);
    try {
      const saved = await persistDraft();
      if (submitForReview) {
        if (saved.status === "DRAFT") await runWorkflowAction(saved.id, "submit-review");
        setNotice("Draft saved and submitted for editorial review.");
      } else {
        setNotice("Draft saved. All three language versions are preserved in SQLite.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The product draft could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    if (!reviewComplete || saving) return;
    setNotice(null);
    setSaving(true);
    try {
      const saved = await persistDraft();
      let status = saved.status;
      if (status === "DRAFT") {
        status = (await runWorkflowAction(saved.id, "submit-review")).status;
      }
      if (status === "IN_REVIEW") {
        await runWorkflowAction(saved.id, "approve");
      }
      await runWorkflowAction(saved.id, "publish");
      setDirty(false);
      setNotice(`${draft.translations.en.name} is approved and published in the collection.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The product could not be published.");
    } finally {
      setSaving(false);
    }
  }

  async function archiveCurrentProduct() {
    if (!persistedId || saving || dirty) return;
    if (!window.confirm("Archive this product and remove it from the storefront?")) return;
    setSaving(true);
    setNotice(null);
    try {
      await runWorkflowAction(persistedId, "archive");
      setReviewed({ accuracy: false, localization: false, images: false, pricing: false });
      setNotice("Product archived and removed from the storefront. It can be restored as a draft.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The product could not be archived.");
    } finally {
      setSaving(false);
    }
  }

  async function restoreArchivedProduct() {
    if (!persistedId || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      await runWorkflowAction(persistedId, "restore-draft");
      setDirty(false);
      setReviewed({ accuracy: false, localization: false, images: false, pricing: false });
      setNotice("Product restored as a draft. Review all details before republishing.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The product could not be restored.");
    } finally {
      setSaving(false);
    }
  }

  if (phase === "brief") {
    return (
      <section className="mt-9 grid gap-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.65fr)]">
        <form className="border-t border-[#bdb9af] pt-7" onSubmit={generateDraft}>
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">01 / Creative brief</p>
              <h2 className="mt-4 max-w-[14ch] font-serif text-[clamp(2rem,4vw,3.9rem)] leading-[1.02] tracking-[-0.035em]">
                Describe the piece you want to develop.
              </h2>
            </div>
            <AdminIcon className="mt-1 hidden h-8 w-8 text-[#777342] sm:block" name="spark" />
          </div>

          <label className="mt-10 block">
            <span className="mb-3 block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#66635c]">Product direction</span>
            <textarea
              autoFocus
              className="min-h-[210px] w-full resize-y border border-[#aaa69c] bg-[#f5f2ec] px-5 py-5 font-serif text-xl leading-8 outline-none placeholder:text-[#9a968d] focus:border-[#777342]"
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Example: A low solid-oak lounge chair with softened rails, woven natural linen, and a generous seat for smaller reading rooms. Natural oil finish, calm proportions, made in small batches."
              required
              value={prompt}
            />
          </label>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-lg text-[11px] leading-5 text-[#77736b]">
              The studio develops product naming, structured details, pricing guidance, and native copy in English, Korean, and Simplified Chinese.
            </p>
            <button
              className="inline-flex min-h-12 items-center gap-3 bg-[#24251f] px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.19em] text-[#f5f1e8] transition-colors hover:bg-[#777342] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={generating || !prompt.trim()}
              type="submit"
            >
              <AdminIcon className={`h-4 w-4 ${generating ? "animate-pulse" : ""}`} name="spark" />
              {generating ? "Developing draft" : "Generate draft"}
            </button>
          </div>
        </form>

        <aside className="border-t border-[#bdb9af] pt-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Editorial standard</p>
          <ol className="mt-8 space-y-0">
            {[
              ["01", "Generate", "Structured content and three localized versions."],
              ["02", "Refine", "Edit every claim, price, finish, and image."],
              ["03", "Review", "Complete the four-part editorial checklist."],
              ["04", "Publish", "Make the approved piece visible in the store."],
            ].map(([number, title, detail]) => (
              <li className="grid grid-cols-[36px_1fr] gap-3 border-b border-[#d0ccc3] py-5" key={number}>
                <span className="font-serif text-sm text-[#777342]">{number}</span>
                <span>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.17em]">{title}</span>
                  <span className="mt-2 block text-xs leading-5 text-[#716e67]">{detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </section>
    );
  }

  if (loadingProduct) {
    return (
      <div aria-live="polite" className="mt-9 grid min-h-[420px] place-items-center border-y border-[#bdb9af] text-center">
        <div><AdminIcon className="mx-auto h-7 w-7 animate-pulse text-[#777342]" name="spark" /><p className="mt-5 font-serif text-2xl">Loading product record.</p></div>
      </div>
    );
  }

  if (productLoadError) {
    return (
      <div role="alert" className="mt-9 grid min-h-[420px] place-items-center border-y border-[#bdb9af] px-6 text-center">
        <div><p className="font-serif text-3xl">Product unavailable.</p><p className="mt-4 text-sm text-[#6b6861]">{productLoadError}</p><Link className="mt-7 inline-block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#5d5d34] underline underline-offset-4" href="/admin/products">Return to products</Link></div>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div aria-label="Product workflow" className="grid grid-cols-4 border-y border-[#bdb9af]">
        {["Brief", "Draft", "Review", phase === "archived" ? "Archived" : "Published"].map((label, index) => {
          const step = index + 1;
          const current = phase === "draft" ? 2 : phase === "review" ? 3 : phase === "published" || phase === "archived" ? 4 : 1;
          return (
            <div
              className={`border-l px-3 py-4 text-center text-[8px] font-semibold uppercase tracking-[0.16em] sm:px-5 ${
                step <= current ? "border-[#777342] text-[#4f512b]" : "border-[#cbc7be] text-[#918d84]"
              }`}
              key={label}
            >
              <span className="mr-2 hidden font-serif text-xs sm:inline">0{step}</span>{label}
            </div>
          );
        })}
      </div>

      {notice ? (
        <div aria-live="polite" className="mt-5 flex items-start gap-3 border-l-2 border-[#777342] bg-[#e5e3d5] px-4 py-3 text-xs leading-5 text-[#55562f]">
          <AdminIcon className="mt-0.5 h-4 w-4 shrink-0" name="spark" />
          {notice}
        </div>
      ) : null}

      <div className="mt-8 grid gap-11 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,.62fr)]">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#bdb9af] pb-5">
            <div>
              <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">AI product draft</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3.5rem)] leading-none tracking-[-0.035em]">
                {draft.translations.en.name}
              </h2>
            </div>
            <StatusPill status={phase === "published" ? "Published" : phase === "archived" ? "Archived" : phase === "review" ? "Review" : "Draft"} />
          </div>

          <section className="mt-8">
            <div className="flex border-b border-[#cbc7be]" role="tablist" aria-label="Product language">
              {(Object.keys(localeLabels) as Locale[]).map((item) => (
                <button
                  aria-selected={locale === item}
                  className={`min-h-11 border-b-2 px-4 text-[9px] font-semibold uppercase tracking-[0.17em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#777342] sm:px-6 ${
                    locale === item ? "border-[#777342] text-[#20211d]" : "border-transparent text-[#7c7971]"
                  }`}
                  key={item}
                  onClick={() => setLocale(item)}
                  role="tab"
                  type="button"
                >
                  {localeLabels[item]}
                </button>
              ))}
            </div>

            <div className="mt-7 grid gap-6">
              <Field disabled={isArchived} label="Product name" onChange={(value) => updateTranslation("name", value)} value={copy.name} />
              <TextArea disabled={isArchived} label="Short description" onChange={(value) => updateTranslation("shortDescription", value)} rows={2} value={copy.shortDescription} />
              <TextArea disabled={isArchived} label="Product description" onChange={(value) => updateTranslation("description", value)} value={copy.description} />
              <TextArea disabled={isArchived} label="Studio story" onChange={(value) => updateTranslation("story", value)} value={copy.story} />
              <div className="grid gap-6 sm:grid-cols-2">
                <Field disabled={isArchived} label="Localized material" onChange={(value) => updateTranslation("material", value)} value={copy.material} />
                <Field disabled={isArchived} label="Localized finish" onChange={(value) => updateTranslation("finish", value)} value={copy.finish} />
                <Field disabled={isArchived} label="Localized dimensions" onChange={(value) => updateTranslation("dimensions", value)} value={copy.dimensions} />
                <Field disabled={isArchived} label="Localized lead time" onChange={(value) => updateTranslation("leadTime", value)} value={copy.leadTime} />
              </div>
              <TextArea disabled={isArchived} label="Care instructions" onChange={(value) => updateTranslation("care", value)} rows={2} value={copy.care} />
            </div>
          </section>

          <section className="mt-12 border-t border-[#bdb9af] pt-7">
            <p className="mb-6 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#777342]">Structured details</p>
            <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              <Field disabled={isArchived} label="SKU" onChange={(value) => updateDraft("sku", value)} value={draft.sku} />
              <label className="block">
                <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">Category</span>
                <select
                  className="h-11 w-full border-b border-[#aaa69c] bg-transparent px-0 text-sm outline-none transition-colors focus:border-[#777342]"
                  disabled={isArchived}
                  onChange={(event) => updateDraft("category", event.target.value as AdminProductCategory)}
                  value={draft.category}
                >
                  {adminProductCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <Field disabled={isArchived} label="Canonical material" onChange={(value) => updateDraft("material", value)} value={draft.material} />
              <Field disabled={isArchived} label="Canonical finish" onChange={(value) => updateDraft("finish", value)} value={draft.finish} />
              <Field disabled={isArchived} label="Canonical dimensions" onChange={(value) => updateDraft("dimensions", value)} value={draft.dimensions} />
              <Field disabled={isArchived} label="Price (USD)" min={0} onChange={(value) => updateDraft("price", Number(value))} type="number" value={draft.price} />
              <Field disabled={isArchived} label="Inventory" min={0} onChange={(value) => updateDraft("stock", Number(value))} type="number" value={draft.stock} />
              <Field disabled={isArchived} label="Lead time (weeks)" min={0} onChange={(value) => updateDraft("leadTimeWeeks", Number(value))} type="number" value={draft.leadTimeWeeks} />
            </div>
          </section>

          <section className="mt-12 border-t border-[#bdb9af] pt-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#777342]">Product imagery</p>
                <p className="mt-2 text-xs text-[#716e67]">Review image crops and material accuracy before approval.</p>
              </div>
              <span className="text-[9px] font-semibold uppercase tracking-[0.17em] text-[#5d5d34]">OpenAI / gpt-image-2</span>
            </div>
            <div className="mt-6 grid gap-4 border border-[#bdb9af] bg-[#e8e5dd] p-5 lg:grid-cols-[minmax(0,1fr)_160px_auto] lg:items-end">
              <label className="block">
                <span className="mb-2 block text-[8px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">Reviewed image brief</span>
                <textarea
                  className="min-h-[88px] w-full resize-y border-b border-[#aaa69c] bg-transparent py-2 text-xs leading-5 outline-none focus:border-[#777342]"
                  disabled={isArchived}
                  onChange={(event) => setImagePrompt(event.target.value)}
                  value={imagePrompt}
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-[8px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">View</span>
                <select
                  className="h-11 w-full border-b border-[#aaa69c] bg-transparent text-xs outline-none focus:border-[#777342]"
                  disabled={isArchived}
                  onChange={(event) => setImageView(event.target.value as ImageView)}
                  value={imageView}
                >
                  <option value="hero">Catalog hero</option>
                  <option value="detail">Material detail</option>
                  <option value="lifestyle">Lifestyle</option>
                </select>
              </label>
              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#24251f] px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#f5f1e8] hover:bg-[#777342] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isArchived || generatingImage || imagePrompt.trim().length < 20}
                onClick={() => void generateProductImage()}
                type="button"
              >
                <AdminIcon className={generatingImage ? "h-3.5 w-3.5 animate-pulse" : "h-3.5 w-3.5"} name="spark" />
                {generatingImage ? "Generating" : "Generate image"}
              </button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {draft.images.map((image, index) => (
                <div className="group relative aspect-[4/3] overflow-hidden bg-[#dcd7cd]" key={`${image}-${index}`}>
                  <Image alt={`${draft.translations.en.name}, view ${index + 1}`} className="object-cover" fill unoptimized={image.startsWith("/api/media/")} sizes="(max-width: 768px) 50vw, 25vw" src={image} />
                  <span className="absolute bottom-2 left-2 bg-[#efede7]/90 px-2 py-1 text-[8px] uppercase tracking-[0.16em]">{index === 0 ? "Primary" : `View 0${index + 1}`}</span>
                  <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                    {index > 0 ? (
                      <button aria-label={`Set image ${index + 1} as primary`} className="bg-[#efede7]/95 px-2 py-1.5 text-[7px] font-semibold uppercase tracking-[0.12em] hover:bg-white disabled:opacity-40" disabled={isArchived} onClick={() => setPrimaryImage(index)} type="button">Set primary</button>
                    ) : null}
                    <button aria-label={`Remove image ${index + 1}`} className="bg-[#24251f]/90 px-2 py-1.5 text-[7px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#853f31] disabled:opacity-40" disabled={isArchived} onClick={() => removeImage(index)} type="button">Remove</button>
                  </div>
                </div>
              ))}
            </div>
            {!draft.images.length ? <p className="mt-6 border border-dashed border-[#aaa69c] px-5 py-10 text-center text-xs text-[#77736b]">Generate or add at least one product image before review.</p> : null}
          </section>
        </div>

        <aside>
          <div className="sticky top-7 border border-[#bdb9af] bg-[#e8e5dd] p-6 sm:p-7">
            <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Editorial review</p>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-[-0.025em]">Verify every detail before publishing.</h2>
            <p className="mt-4 text-xs leading-5 text-[#6e6b64]">Approval is intentionally manual. AI develops the draft; an administrator remains responsible for every published claim.</p>

            <div className="mt-7 space-y-0 border-t border-[#c4c0b6]">
              {reviewItems.map((item) => (
                <label className="flex cursor-pointer gap-3 border-b border-[#c9c5bb] py-4" key={item.id}>
                  <input
                    checked={reviewed[item.id]}
                    className="peer sr-only"
                    disabled={isArchived || (item.id === "images" && draft.images.length === 0)}
                    onChange={(event) => setReviewed((current) => ({ ...current, [item.id]: event.target.checked }))}
                    type="checkbox"
                  />
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center border border-[#89857c] text-transparent peer-checked:border-[#777342] peer-checked:bg-[#777342] peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#777342]"><AdminIcon className="h-3 w-3" name="check" weight="bold" /></span>
                  <span>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.13em]">{item.title}</span>
                    <span className="mt-1.5 block text-[11px] leading-[1.55] text-[#706d66]">{item.detail}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-7 grid gap-3">
              {phase === "archived" ? (
                <>
                  <div className="border border-[#9a685c] bg-[#eadbd5] px-4 py-4 text-center text-[10px] font-semibold uppercase tracking-[0.17em] text-[#6f3f35]">Archived from storefront</div>
                  <button
                    className="min-h-11 border border-[#777342] px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.17em] text-[#55572f] transition-colors hover:bg-[#dde0cb]"
                    disabled={saving}
                    onClick={() => void restoreArchivedProduct()}
                    type="button"
                  >
                    {saving ? "Restoring product" : "Restore as draft"}
                  </button>
                </>
              ) : phase === "published" ? (
                <>
                  <div className="border border-[#777342] bg-[#dde0cb] px-4 py-4 text-center text-[10px] font-semibold uppercase tracking-[0.17em] text-[#53552d]">Published to storefront</div>
                  <p className="text-center text-[10px] leading-4 text-[#6f6b63]">Editing a live product creates a new draft state and invalidates its prior approval.</p>
                  <button
                    className="min-h-11 border border-[#9a685c] px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.17em] text-[#713f35] transition-colors hover:bg-[#eadbd5]"
                    disabled={saving || dirty}
                    onClick={() => void archiveCurrentProduct()}
                    type="button"
                  >
                    {saving ? "Archiving product" : "Archive product"}
                  </button>
                </>
              ) : (
                <button
                  className="min-h-12 bg-[#24251f] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.19em] text-[#f5f1e8] transition-colors hover:bg-[#777342] disabled:cursor-not-allowed disabled:bg-[#aaa69d]"
                  disabled={!reviewComplete || saving}
                  onClick={publish}
                  type="button"
                >
                  {saving ? "Publishing product" : "Approve & publish product"}
                </button>
              )}
              {phase !== "published" && phase !== "archived" ? (
                <button
                  className="min-h-11 border border-[#aaa69c] px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.17em] transition-colors hover:bg-[#dedad0]"
                  disabled={saving}
                  onClick={() => void saveDraft(phase === "draft")}
                  type="button"
                >
                  {saving ? "Saving draft" : phase === "draft" ? "Save & submit for review" : "Save draft"}
                </button>
              ) : null}
            </div>

            {!reviewComplete && phase !== "published" && phase !== "archived" ? (
              <p className="mt-4 text-center text-[10px] leading-4 text-[#7c786f]">Complete all four review items to unlock publishing.</p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
