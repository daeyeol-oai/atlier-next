import type { PDFFont, PDFPage, RGB } from "pdf-lib";

function normalize(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

function supportsCharacter(font: PDFFont, character: string) {
  try {
    font.encodeText(character);
    return true;
  } catch {
    return false;
  }
}

function glyphForCharacter(
  character: string,
  latin: PDFFont,
  international: PDFFont,
) {
  if (supportsCharacter(latin, character)) {
    return { character, font: latin };
  }
  if (supportsCharacter(international, character)) {
    return { character, font: international };
  }
  return { character: "?", font: latin };
}

export function requiresInternationalFont(values: string[], latin: PDFFont) {
  return values.some((value) =>
    Array.from(normalize(value)).some(
      (character) => !supportsCharacter(latin, character),
    ),
  );
}

export function wrapMixedText(
  value: string,
  latin: PDFFont,
  international: PDFFont,
  size: number,
  maxWidth: number,
) {
  const lines: string[] = [];
  let current = "";
  let width = 0;

  for (const character of Array.from(normalize(value))) {
    const glyph = glyphForCharacter(character, latin, international);
    const characterWidth = glyph.font.widthOfTextAtSize(glyph.character, size);
    if (current && width + characterWidth > maxWidth) {
      const completed = current.trimEnd();
      if (completed) lines.push(completed);
      current = glyph.character.trimStart();
      width = current ? characterWidth : 0;
      continue;
    }
    current += glyph.character;
    width += characterWidth;
  }

  if (current.trim()) lines.push(current.trimEnd());
  return lines;
}

export function drawMixedText(
  page: PDFPage,
  value: string,
  options: {
    x: number;
    y: number;
    size: number;
    latin: PDFFont;
    international: PDFFont;
    color: RGB;
  },
) {
  const text = normalize(value);
  let x = options.x;
  let activeFont: PDFFont | null = null;
  let run = "";

  const flush = () => {
    if (!run || !activeFont) return;
    page.drawText(run, {
      x,
      y: options.y,
      size: options.size,
      font: activeFont,
      color: options.color,
    });
    x += activeFont.widthOfTextAtSize(run, options.size);
    run = "";
  };

  for (const character of Array.from(text)) {
    const glyph = glyphForCharacter(
      character,
      options.latin,
      options.international,
    );
    if (activeFont && glyph.font !== activeFont) flush();
    activeFont = glyph.font;
    run += glyph.character;
  }
  flush();
  return x;
}
