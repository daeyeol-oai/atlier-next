import { describe, expect, it } from "vitest";
import {
  getLocalizedAlternates,
  getStorePageMetadata,
} from "@/lib/store/metadata";

describe("storefront metadata", () => {
  it("localizes titles without duplicating the brand suffix", () => {
    expect(getStorePageMetadata("en", "signIn").title).toBe("Sign in");
    expect(getStorePageMetadata("ko", "signIn").title).toBe("로그인");
    expect(getStorePageMetadata("zh", "signIn").title).toBe("登录");
  });

  it("publishes language alternates for the equivalent localized route", () => {
    expect(getLocalizedAlternates("/product/oak-chair")).toEqual({
      languages: {
        en: "/en/product/oak-chair",
        ko: "/ko/product/oak-chair",
        "zh-CN": "/zh/product/oak-chair",
      },
    });
  });

  it("uses localized descriptions for customer-facing pages", () => {
    expect(getStorePageMetadata("ko", "checkout").description).toContain(
      "카드 정보는 수집하지 않으며",
    );
    expect(getStorePageMetadata("zh", "wishlist").description).toContain(
      "浏览时收藏作品",
    );
  });
});
