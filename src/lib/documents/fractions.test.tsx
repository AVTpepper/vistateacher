import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { InlineFractions } from "@/components/inline-fractions";
import { fractionRuns } from "./fractions";
describe("inline teaching fractions", () => {
  it("keeps punctuation and comparison signs around stacked numbers", () => {
    expect(fractionRuns("Compare 5/8<3/4.")).toEqual([
      "Compare ",
      { numerator: "5", denominator: "8" },
      "<",
      { numerator: "3", denominator: "4" },
      ".",
    ]);
  });
  it("preserves dates, paths, identifiers, decimals and zero denominators", () => {
    const text =
      "2026/12/26 12/26/2026 2025/26 https://site/3/4 v2/3 1.5/2 4/0";
    expect(fractionRuns(text)).toEqual([text]);
  });
  it("exposes one accessible label for each fraction", () => {
    const html = renderToStaticMarkup(
      <InlineFractions text="Rewrite 3/4 as 6/8." />,
    );
    expect(html.match(/role="math"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="3/4"');
    expect(html).toContain('aria-label="6/8"');
  });
});
