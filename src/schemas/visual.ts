import { z } from "zod";

const label = z.string().trim().min(1).max(16);
const base = {
  questionId: z.string().min(1).max(40),
  caption: z.string().trim().min(1).max(140),
};
export const visualSchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("strips"),
    parts: z.array(z.number().int().min(1).max(20)).min(1).max(4),
  }),
  z.object({
    ...base,
    kind: z.literal("numberLine"),
    start: z.number().int().min(-999).max(999),
    end: z.number().int().min(-999).max(999),
    intervals: z.number().int().min(2).max(12),
  }),
  z.object({
    ...base,
    kind: z.literal("barChart"),
    bars: z
      .array(z.object({ label, value: z.number().int().min(0).max(1000) }))
      .min(2)
      .max(6),
  }),
  z.object({
    ...base,
    kind: z.literal("table"),
    headers: z.array(label).min(2).max(4),
    rows: z
      .array(
        z.object({ cells: z.array(z.string().trim().max(18)).min(2).max(4) }),
      )
      .min(1)
      .max(6),
  }),
  z.object({
    ...base,
    kind: z.literal("sequence"),
    steps: z.array(z.string().trim().max(16)).min(2).max(4),
  }),
]);
export type Visual = z.infer<typeof visualSchema>;
export function validateVisual(v: Visual) {
  if (v.kind === "numberLine" && v.end <= v.start)
    throw Error("Number line endpoints must increase.");
  if (
    v.kind === "table" &&
    v.rows.some((r) => r.cells.length !== v.headers.length)
  )
    throw Error("Each table row must match the column headings.");
  if (
    v.kind === "barChart" &&
    (!v.bars.some((b) => b.value > 0) ||
      new Set(v.bars.map((b) => b.label)).size !== v.bars.length)
  )
    throw Error("Use unique bar labels and at least one positive value.");
  if (v.kind === "sequence" && !v.steps.some(Boolean))
    throw Error("Include a starting clue in the sequence.");
}
