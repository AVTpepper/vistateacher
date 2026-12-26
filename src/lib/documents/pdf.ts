import "server-only";
import { mathRuns, type Atom } from "./inline-math";
import { visualCaption, visualRows, cellWidth } from "./visual";
import type { Visual } from "@/schemas/visual";

import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import type { TeachingDocument } from "@/lib/documents/docx";

export class UnsupportedPdfTextError extends Error {
  constructor() {
    super(
      "This PDF font does not support every character in this document. Download Word to preserve all text.",
    );
  }
}

type FontSet = {
  body: PDFFont;
  heading: PDFFont;
  fallback: PDFFont;
  coverage: Map<PDFFont, Set<number>>;
};
let fontFiles: Promise<Buffer[]> | undefined;
async function loadFonts(document: PDFDocument): Promise<FontSet> {
  fontFiles ??= Promise.all(
    [
      "Plus-Jakarta-Sans-Variable.ttf",
      "DM-Serif-Display-Regular.ttf",
      "JetBrains-Mono-Variable.ttf",
    ].map((name) =>
      readFile(path.join(process.cwd(), "public", "fonts", name)),
    ),
  );
  document.registerFontkit(fontkit);
  const [body, heading, fallback] = await Promise.all(
    (await fontFiles).map((bytes) =>
      document.embedFont(bytes, { subset: true }),
    ),
  );
  return {
    body,
    heading,
    fallback,
    coverage: new Map(
      [body, heading, fallback].map((font) => [
        font,
        new Set(font.getCharacterSet()),
      ]),
    ),
  };
}

/** Wrap by measured glyph widths; long URLs and unspaced text also fit. */
export function wrapPdfText(
  text: string,
  measure: (text: string) => number,
  width: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.normalize("NFC").split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= width) {
        line = candidate;
        continue;
      }
      if (line) {
        lines.push(line);
        line = "";
      }
      for (const character of word) {
        if (line && measure(line + character) > width) {
          lines.push(line);
          line = "";
        }
        if (measure(character) > width)
          throw new Error("PDF text column is too narrow.");
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createTeachingPdf({
  title,
  subtitle,
  sections,
  layout,
  emptyText = "None specified",
}: TeachingDocument): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const fonts = await loadFonts(document);
  document.setTitle(title);
  document.setCreator("VistaTeacher");
  const chooseFont = (character: string, heading: boolean) => {
    const code = character.codePointAt(0)!;
    const preferred = heading ? fonts.heading : fonts.body;
    for (const font of [preferred, fonts.body, fonts.fallback])
      if (fonts.coverage.get(font)!.has(code)) return font;
    throw new UnsupportedPdfTextError();
  };
  const advances = new Map<string, number>();
  const plainWidth = (text: string, size: number, heading: boolean) =>
    Array.from(text).reduce((width, character) => {
      const key = `${heading}:${size}:${character}`;
      let advance = advances.get(key);
      if (advance === undefined) {
        advance = chooseFont(character, heading).widthOfTextAtSize(
          character,
          size,
        );
        advances.set(key, advance);
      }
      return width + advance;
    }, 0);
  // Use the same recursive geometry for measurement and painting.
  function atomWidth(a: Atom, size: number): number {
    if (typeof a === "string") return plainWidth(a, size, false);
    if ("root" in a)
      return (
        size * 1.04 + a.root.reduce((sum, c) => sum + atomWidth(c, size), 0)
      );
    if ("base" in a)
      return (
        plainWidth(a.base, size, false) +
        plainWidth(a.power, size * 0.72, false) +
        size * 0.1
      );
    return (
      Math.max(
        plainWidth(a.numerator, size * 0.8, false),
        plainWidth(a.denominator, size * 0.8, false),
      ) +
      size * 0.48
    );
  }
  const measure = (text: string, size: number, bold: boolean) =>
    mathRuns(text).reduce(
      (w, part) =>
        w +
        (typeof part === "string"
          ? plainWidth(part, size, bold)
          : part.atoms.reduce((n, a) => n + atomWidth(a, size), 0)),
      0,
    );
  const leading = (text: string, size: number) =>
    size +
    6 +
    (mathRuns(text).some((x) => typeof x !== "string") ? size * 0.85 : 0);
  const heightOf = (lines: string[], size: number) =>
    lines.reduce((h, t) => h + leading(t, size), 0);
  let page = document.addPage([595.28, 841.89]); // A4 for classroom printing.
  let y = 0;
  const startPage = (first = false) => {
    if (!first) page = document.addPage([595.28, 841.89]);
    page.drawRectangle({
      x: 0,
      y: 810,
      width: 595.28,
      height: 32,
      color: rgb(0.33, 0.02, 0.15),
    });
    page.drawText("VistaTeacher", {
      x: 48,
      y: 820,
      size: 12,
      font: fonts.body,
      color: rgb(1, 1, 1),
    });
    page.drawText(String(document.getPageCount()), {
      x: 540,
      y: 25,
      size: 9,
      font: fonts.body,
      color: rgb(0.4, 0.35, 0.32),
    });
    y = 782;
  };
  startPage(true);
  const line = (text: string, size: number, heading = false, indent = 0) => {
    const height = leading(text, size);
    if (y - height < 33) startPage();
    const baseline = y - (height - size - 6) * 0.5;
    let x = 48 + indent;
    let run = "";
    let runFont: PDFFont | undefined;
    const flush = () => {
      if (!run || !runFont) return;
      page.drawText(run, {
        x,
        y: baseline,
        size,
        font: runFont,
        color: heading ? rgb(0.26, 0.06, 0.14) : rgb(0.1, 0.16, 0.19),
      });
      x += plainWidth(run, size, heading);
      run = "";
    };
    const ink = heading ? rgb(0.26, 0.06, 0.14) : rgb(0.1, 0.16, 0.19);
    const mathText = (t: string, left: number, base: number, scale: number) => {
      for (const ch of t) {
        const font = chooseFont(ch, false);
        page.drawText(ch, { x: left, y: base, size: scale, font, color: ink });
        left += plainWidth(ch, scale, false);
      }
    };
    function paint(a: Atom) {
      const width = atomWidth(a, size);
      if (typeof a === "string") {
        mathText(a, x, baseline, size);
        x += width;
        return;
      }
      if ("base" in a) {
        mathText(a.base, x, baseline, size);
        mathText(
          a.power,
          x + plainWidth(a.base, size, false) + size * 0.04,
          baseline + size * 0.58,
          size * 0.72,
        );
        x += width;
        return;
      }
      if ("root" in a) {
        const left = x;
        const high =
          baseline +
          size * (a.root.some((c) => typeof c !== "string") ? 1.32 : 0.98);
        const points = [
          [x + 0.03 * size, baseline + 0.4 * size],
          [x + 0.22 * size, baseline + 0.48 * size],
          [x + 0.45 * size, baseline - 0.08 * size],
          [x + 0.78 * size, high],
          [x + width - 0.04 * size, high],
        ];
        for (let i = 1; i < points.length; i++)
          page.drawLine({
            start: { x: points[i - 1][0], y: points[i - 1][1] },
            end: { x: points[i][0], y: points[i][1] },
            thickness: size * 0.065,
            color: ink,
          });
        x += 0.89 * size;
        a.root.forEach(paint);
        x = left + width;
        return;
      }
      const part = a;
      const mid = baseline + size * 0.33;
      const color = heading ? rgb(0.26, 0.06, 0.14) : rgb(0.1, 0.16, 0.19);
      page.drawLine({
        start: { x: x + size * 0.08, y: mid },
        end: { x: x + width - size * 0.08, y: mid },
        thickness: size * 0.065,
        color,
      });
      for (const [digits, offset] of [
        [part.numerator, 0.17],
        [part.denominator, -0.79],
      ] as const) {
        page.drawText(digits, {
          x: x + (width - plainWidth(digits, size * 0.8, false)) / 2,
          y: mid + offset * size,
          size: size * 0.8,
          font: fonts.body,
          color,
        });
      }
      x += width;
    }
    for (const part of mathRuns(text)) {
      if (typeof part !== "string") {
        flush();
        part.atoms.forEach(paint);
        continue;
      }
      for (const character of part) {
        const font = chooseFont(character, heading);
        if (font !== runFont) {
          flush();
          runFont = font;
        }
        run += character;
      }
    }
    flush();
    y -= height;
  };
  const wrap = (t: string, size: number, bold = false, width = 499) => {
    // Keep a short expression together even when its source contains spaces.
    const expressions = new Map<string, string>();
    let next = 0xe000;
    const encoded = mathRuns(t)
      .map((part) => {
        if (typeof part === "string") return part;
        if (measure(part.source, size, bold) > width) return part.source;
        while (next <= 0xf8ff && t.includes(String.fromCharCode(next))) next++;
        if (next > 0xf8ff) return part.source;
        const code = String.fromCharCode(next++);
        expressions.set(code, part.source);
        return code;
      })
      .join("");
    const decode = (x: string) =>
      x.replace(/[\ue000-\uf8ff]/g, (c) => expressions.get(c) ?? c);
    return wrapPdfText(
      encoded,
      (x) => measure(decode(x), size, bold),
      width,
    ).map(decode);
  };
  const draw = (lines: string[], size: number, bold = false, indent = 0) => {
    for (const t of lines) line(t, size, bold, indent);
  };
  const box = (v: Visual) => {
    const caption = wrap(visualCaption(v), 10);
    const rows = visualRows(v).map((row) => {
      const cells = row.map((c) => {
        const width = cellWidth(c, row) * 480;
        const lines = c.text ? wrap(c.text, 10, false, width - 6) : [];
        return { width, lines, shade: c.shade };
      });
      return {
        cells,
        height: Math.max(23, ...cells.map((c) => heightOf(c.lines, 10) + 6)),
      };
    });
    const gap = v.kind === "strips" ? 7 : 0;
    const height =
      heightOf(caption, 10) +
      rows.reduce((n, r) => n + r.height + gap, 0) +
      (v.kind === "numberLine" ? 21 : 0) +
      10;
    return {
      height,
      paint() {
        if (y - height < 44) startPage();
        draw(caption, 10);
        for (const row of rows) {
          let x = 54;
          for (const c of row.cells) {
            const borderColor = rgb(0.16, 0.35, 0.36);
            if (v.kind === "numberLine") {
              page.drawLine({
                start: { x, y: y - 12 },
                end: { x: x + c.width, y: y - 12 },
                color: borderColor,
                thickness: 1,
              });
              for (const xx of [x, x + c.width])
                page.drawLine({
                  start: { x: xx, y: y - 6 },
                  end: { x: xx, y: y - 18 },
                  color: borderColor,
                  thickness: 1,
                });
            } else {
              page.drawRectangle({
                x,
                y: y - row.height,
                width: c.width,
                height: row.height,
                borderColor,
                borderWidth: 0.7,
                color: c.shade ? rgb(0.62, 0.83, 0.8) : rgb(1, 1, 1),
              });
            }
            const top = y;
            y -= 14;
            for (const t of c.lines)
              line(
                t,
                10,
                false,
                x - 48 + (c.width - measure(t, 10, false)) / 2,
              );
            y = top;
            x += c.width;
          }
          y -= row.height + gap;
        }
        if (v.kind === "numberLine") {
          const baseline = y;
          line(String(v.start), 10, false, 6);
          y = baseline;
          line(
            String(v.end),
            10,
            false,
            486 - measure(String(v.end), 10, false),
          );
          y -= 5;
        }
        y -= 10;
      },
    };
  };
  draw(wrap(title, 21, true), 21, true);
  draw(wrap(subtitle, 10), 10);
  y -= 10;
  const isSheet = layout === "student" || layout === "key";
  const groups = sections.map(([heading, items, v]) => {
    const size = isSheet ? 12 : 14;
    const body = layout === "student" ? 11 : 10;
    const head = wrap(heading, size, true);
    const visual = v ? box(v) : undefined;
    const blocks = (items.length ? items : emptyText ? [emptyText] : []).map(
      (t) => {
        const rule = /^_{10,}$/.test(t);
        const lines = rule ? [] : wrap(t, body, false, 487);
        return {
          rule,
          lines,
          height: rule ? 24 : heightOf(lines, body) + 4,
        };
      },
    );
    const intro = heightOf(head, size) + (visual?.height ?? 0);
    const total = intro + blocks.reduce((n, b) => n + b.height, 0);
    const keep =
      total <= 720 && layout !== "lesson"
        ? total
        : intro + (blocks[0]?.height ?? 0);
    return { keep, total, visual, head, size, body, blocks };
  });
  for (const [index, group] of groups.entries()) {
    const { keep, total, visual, head, size, body, blocks } = group;
    // Avoid a nearly empty last page when the last two questions fit together.
    const tail = groups[index + 1];
    if (
      isSheet &&
      index === groups.length - 2 &&
      index > 0 &&
      tail.total < 200 &&
      total + tail.total + 10 <= 720 &&
      y < 52 + total + tail.total + 10 &&
      y < 782
    )
      startPage();
    if (y < 52 + Math.min(keep, 720) && y < 782) startPage();
    draw(head, size, true);
    visual?.paint();
    for (const b of blocks) {
      if (y < 52 + Math.min(720, b.height) && y < 782) startPage();
      if (b.rule) {
        page.drawLine({
          start: { x: 58, y: y - 8 },
          end: { x: 540, y: y - 8 },
          thickness: 0.6,
          color: rgb(0.52, 0.61, 0.61),
        });
        y -= 24;
      } else {
        draw(b.lines, body, false, 10);
        y -= 4;
      }
    }
    y -= 10;
  }
  return document.save();
}
