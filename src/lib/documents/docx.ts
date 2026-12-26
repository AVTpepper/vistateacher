import "server-only";
import { mathRuns, type Atom } from "./inline-math";
import type { Visual } from "@/schemas/visual";
import { cellWidth, visualCaption, visualRows } from "./visual";
import {
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  HeightRule,
  TableLayoutType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  Math as Equation,
  MathFraction,
  MathRun,
  MathRadical,
  MathSuperScript,
  type MathComponent,
} from "docx";

function mathNode(a: Atom): MathComponent {
  if (typeof a === "string") return new MathRun(a);
  if ("root" in a) return new MathRadical({ children: a.root.map(mathNode) });
  if ("base" in a)
    return new MathSuperScript({
      children: [new MathRun(a.base)],
      superScript: [new MathRun(a.power)],
    });
  return new MathFraction({
    numerator: [new MathRun(a.numerator)],
    denominator: [new MathRun(a.denominator)],
  });
}
function inline(
  text: string,
  style: { bold?: boolean; color?: string; size?: number } = {},
) {
  return mathRuns(text).map((part) =>
    typeof part === "string"
      ? new TextRun({ text: part, ...style })
      : new Equation({ children: part.atoms.map(mathNode) }),
  );
}

export type TeachingDocument = {
  title: string;
  subtitle: string;
  sections: ReadonlyArray<readonly [string, readonly string[], Visual?]>;
  layout?: "lesson" | "key" | "student";
  bullets?: boolean;
  emptyText?: string;
};

export function safeDocumentName(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80) || "teaching-resource"
  );
}
export async function createTeachingDocx({
  title,
  subtitle,
  sections,
  layout,
  bullets = false,
  emptyText = "None specified",
}: TeachingDocument): Promise<Uint8Array> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "VistaTeacher", bold: true, color: "590D29" }),
      ],
    }),
    new Paragraph({
      children: inline(title),
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({ text: subtitle, alignment: AlignmentType.CENTER }),
  ];
  for (const [heading, items, visual] of sections) {
    children.push(
      new Paragraph({
        children: inline(heading, {
          bold: true,
          color: layout === "lesson" ? "075E59" : "2E2027",
          size: layout === "lesson" ? 28 : 24,
        }),
        spacing: { before: 200, after: 80 },
        keepLines: true,
        keepNext: true,
      }),
    );
    if (visual) {
      children.push(
        new Paragraph({
          children: inline(visualCaption(visual)),
          keepNext: true,
        }),
      );
      for (const row of visualRows(visual)) {
        const widths = row.map((c) => Math.round(cellWidth(c, row) * 8800));
        children.push(
          new Table({
            layout: TableLayoutType.FIXED,
            width: { size: 8800, type: WidthType.DXA },
            columnWidths: widths,
            rows: [
              new TableRow({
                cantSplit: true,
                height: { value: 420, rule: HeightRule.ATLEAST },
                children: row.map(
                  (c, i) =>
                    new TableCell({
                      width: { size: widths[i], type: WidthType.DXA },
                      shading: { fill: c.shade ? "96CEC5" : "FFFFFF" },
                      children: [
                        new Paragraph({
                          children: inline(c.text),
                          alignment: AlignmentType.CENTER,
                          keepNext: true,
                        }),
                      ],
                    }),
                ),
              }),
            ],
          }),
        );
        if (visual.kind === "strips")
          children.push(
            new Paragraph({ spacing: { line: 100 }, keepNext: true }),
          );
      }
      if (visual.kind === "numberLine")
        children.push(
          new Paragraph({
            children: [
              new TextRun(String(visual.start)),
              new TextRun("\t" + visual.end),
            ],
            tabStops: [{ type: "right", position: 8800 }],
            keepNext: true,
          }),
        );
    }
    const lines = items.length ? items : emptyText ? [emptyText] : [];
    for (const [i, item] of lines.entries())
      children.push(
        new Paragraph({
          children: inline(item),
          keepLines: true,
          keepNext:
            layout !== "lesson" &&
            i < lines.length - 1 &&
            lines.join("").length < 1000 &&
            lines.length < 12,
          spacing: { after: /^_{10}/.test(item) ? 140 : 75 },
          ...(bullets ? { bullet: { level: 0 } } : {}),
        }),
      );
  }
  return new Uint8Array(
    await Packer.toBuffer(new Document({ sections: [{ children }] })),
  );
}
