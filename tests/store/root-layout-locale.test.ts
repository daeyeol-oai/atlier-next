import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";
import { DOCUMENT_LOCALE_HEADER } from "@/lib/store/document-locale";

const headersMock = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({ headers: headersMock }));

describe("root document language", () => {
  beforeEach(() => {
    headersMock.mockReset();
  });

  it.each([
    ["en", "en"],
    ["ko", "ko"],
    ["zh", "zh-CN"],
  ])("renders %s requests with the %s HTML language tag", async (locale, tag) => {
    headersMock.mockResolvedValue(
      new Headers({ [DOCUMENT_LOCALE_HEADER]: locale }),
    );

    const markup = renderToStaticMarkup(
      await RootLayout({ children: createElement("main", null, "ATLIER") }),
    );

    expect(markup).toContain(`<html lang="${tag}">`);
  });
});
