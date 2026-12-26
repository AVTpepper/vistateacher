import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { InlineFractions } from "@/components/inline-fractions";
import { fractionRuns } from "./fractions";
import { mathRuns } from "./inline-math";
describe("inline teaching fractions", () => {
  it("uses structured math for equations, roots, powers and fractions together", () => {
    const html = renderToStaticMarkup(
      <InlineFractions text="Find sqrt(x^2 + 9) = 5. Check 2³ = 8 and 1/2 + 1/4 = 3/4." />,
    );
    expect(html.match(/<msup>/g)).toHaveLength(2);
    expect(html).toContain("<msqrt>");
    expect(html.match(/<mfrac>/g)).toHaveLength(3);
    expect(html).toContain("<mo>=</mo>");
    expect(html).not.toContain("NaN");
  });
  it("accepts common input forms and leaves ordinary text and incomplete syntax alone", () => {
    expect(mathRuns("x^{-2} = 1/4")).toEqual([
      {
        source: "x^{-2} = 1/4",
        atoms: [
          { base: "x", power: "−2" },
          " = ",
          { numerator: "1", denominator: "4" },
        ],
      },
    ]);
    for (const text of [
      "√25",
      String.raw`\sqrt{81}`,
      String.raw`\frac{3}{4}`,
      "3x + 2 = 11",
      "x² + y² = 25",
    ])
      expect(typeof mathRuns(text)[0]).toBe("object");
    for (const text of [
      "2026/12/26",
      "https://site.test/3/4",
      "student_id",
      "sqrt(",
      "plan A",
      "01/02/2026",
    ])
      expect(mathRuns(text)).toEqual([text]);
  });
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
