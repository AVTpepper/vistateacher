import { createElement as el } from "react";
import { mathRuns, type Atom } from "@/lib/documents/inline-math";

function mathNode(atom: Atom, index: number): React.ReactElement {
  const props = { key: index };
  if (typeof atom === "string") {
    const token = atom.trim();
    return el(
      /^[a-zA-Z]$/.test(token)
        ? "mi"
        : /^\d+(?:\.\d+)?$/.test(token)
          ? "mn"
          : token.length === 1
            ? "mo"
            : "mtext",
      props,
      token,
    );
  }
  if ("root" in atom) return el("msqrt", props, ...atom.root.map(mathNode));
  if ("power" in atom)
    return el("msup", props, mathNode(atom.base, 0), mathNode(atom.power, 1));
  return el(
    "mfrac",
    props,
    el("mn", null, atom.numerator),
    el("mn", null, atom.denominator),
  );
}

// Native MathML preserves mathematical structure for assistive tools and printing.
export function InlineFractions({ text }: { text: string }) {
  return (
    <>
      {mathRuns(text).map((part, i) =>
        typeof part === "string"
          ? part
          : el(
              "math",
              {
                key: i,
                display: "inline",
                role: "math",
                "aria-label": part.source,
                className:
                  "mx-[0.1em] max-w-full align-baseline text-[1.08em] font-normal",
              },
              el(
                "mstyle",
                { displaystyle: "true" },
                ...part.atoms.map(mathNode),
              ),
            ),
      )}
    </>
  );
}
