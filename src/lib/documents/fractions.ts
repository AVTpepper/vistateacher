export type Fraction = { numerator: string; denominator: string };

// Preserve ordinary prose, paths, dates with a year, decimals and identifiers.
// Keep source text untouched so teachers can edit and copy slash notation.
const token =
  /(?<![\p{L}\p{N}_/.])(\d{1,5})[⁄/]([1-9]\d{0,4})(?![\p{L}\p{N}_/]|[.]\d)/gu;
export function fractionRuns(text: string): (string | Fraction)[] {
  const runs: (string | Fraction)[] = [];
  let offset = 0;
  for (const m of text.matchAll(token)) {
    const [whole, numerator, denominator] = m;
    if (
      /^(?:19|20)\d{2}$/.test(numerator) ||
      /^(?:19|20)\d{2}$/.test(denominator)
    )
      continue;
    if (m.index > offset) runs.push(text.slice(offset, m.index));
    runs.push({ numerator, denominator });
    offset = m.index + whole.length;
  }
  if (offset < text.length || !runs.length) runs.push(text.slice(offset));
  return runs;
}
