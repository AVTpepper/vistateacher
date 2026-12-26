import { fractionRuns } from "@/lib/documents/fractions";

export function InlineFractions({ text }: { text: string }) {
  return (
    <>
      {fractionRuns(text).map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <span
            key={i}
            role="math"
            aria-label={part.numerator + "/" + part.denominator}
            className="mx-[0.1em] inline-grid text-center align-middle text-[0.82em] leading-[1.15] font-medium whitespace-nowrap tabular-nums"
          >
            <span className="border-b-[0.075em] border-current px-[0.16em] pb-[0.07em]">
              {part.numerator}
            </span>
            <span className="sr-only">/</span>
            <span className="px-[0.16em] pt-[0.07em]">{part.denominator}</span>
          </span>
        ),
      )}
    </>
  );
}
