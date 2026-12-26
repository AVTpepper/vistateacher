import { InlineFractions } from "@/components/inline-fractions";
import type { Visual } from "@/schemas/visual";
import {
  visualCaption,
  visualRows,
  cellWidth,
  visualDescription,
} from "@/lib/documents/visual";

export function WorksheetVisual({ visual: v }: { visual: Visual }) {
  return (
    <figure
      className="my-3 max-w-full overflow-x-auto"
      aria-label={visualDescription(v)}
    >
      <figcaption className="mb-2 text-sm font-medium">
        <InlineFractions text={visualCaption(v)} />
      </figcaption>
      <div className="max-w-xl min-w-72">
        {visualRows(v).map((row, i) => (
          <div key={i} className={v.kind === "strips" ? "mb-2 flex" : "flex"}>
            {row.map((c, j) => (
              <div
                key={j}
                className={`min-h-7 border border-slate-600 text-center text-sm break-words ${c.shade ? "print:print-color-adjust-exact bg-teal-200 text-slate-900" : ""} ${v.kind === "numberLine" ? "border-t-0" : ""}`}
                style={{ width: cellWidth(c, row) * 100 + "%" }}
              >
                <InlineFractions text={c.text} />
              </div>
            ))}
          </div>
        ))}
        {v.kind === "numberLine" && (
          <div className="flex justify-between">
            <span>{v.start}</span>
            <span>{v.end}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
