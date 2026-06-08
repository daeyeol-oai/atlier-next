import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import fontkit from "@pdf-lib/fontkit";
import type { PDFDocument } from "pdf-lib";

let cjkFontBytes: Promise<Uint8Array> | undefined;

function loadCjkFont() {
  cjkFontBytes ??= readFile(
    join(process.cwd(), "public", "fonts", "NotoSansCJKkr-Regular.otf"),
  ).then((bytes) => new Uint8Array(bytes));
  return cjkFontBytes;
}

export async function embedAtlierCjkFont(pdf: PDFDocument) {
  pdf.registerFontkit(fontkit);
  return pdf.embedFont(await loadCjkFont(), { subset: true });
}
