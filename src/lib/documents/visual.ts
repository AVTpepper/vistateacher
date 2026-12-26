import type { Visual } from "@/schemas/visual";
export type Cell = { text: string; weight: number; shade: boolean };
const cell = (text = "", weight = 1, shade = false): Cell => ({
  text,
  weight,
  shade,
});
// A common row model keeps geometry and labels consistent across PDF, Word and the web.
export function visualRows(v: Visual): Cell[][] {
  switch (v.kind) {
    case "strips":
      return v.parts.map((n) => Array.from({ length: n }, () => cell()));
    case "table":
      return [
        v.headers.map((h) => cell(h, 1, true)),
        ...v.rows.map((r) => r.cells.map((c) => cell(c))),
      ];
    case "barChart": {
      const max = Math.max(...v.bars.map((b) => b.value), 1);
      return v.bars.map((b) => [
        cell(b.label, 0.42),
        ...(b.value ? [cell("", b.value / max, true)] : []),
        ...(max > b.value ? [cell("", (max - b.value) / max)] : []),
        cell(String(b.value), 0.18),
      ]);
    }
    case "numberLine":
      return [Array.from({ length: v.intervals }, () => cell())];
    case "sequence":
      return [
        v.steps.flatMap((step, i) =>
          i ? [cell("→", 0.18), cell(step)] : [cell(step)],
        ),
      ];
  }
}
export function visualCaption(v: Visual) {
  return v.kind === "numberLine"
    ? v.caption + " (" + v.start + " – " + v.end + ")"
    : v.caption;
}
export function cellWidth(c: Cell, row: Cell[]) {
  return c.weight / row.reduce((n, x) => n + x.weight, 0);
}
export function visualDescription(v: Visual) {
  return [
    visualCaption(v),
    v.kind === "strips"
      ? v.parts.join(" / ")
      : v.kind === "numberLine"
        ? String(v.intervals)
        : visualRows(v)
            .map((row) => row.map((c) => c.text).join(" "))
            .join(", "),
  ].join(" · ");
}
