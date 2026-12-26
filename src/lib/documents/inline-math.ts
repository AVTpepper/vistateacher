import { fractionRuns, type Fraction } from "./fractions";

// A bounded presentation grammar, never an evaluator. Unmatched text stays editable.
export type Atom =
  string | Fraction | { base: string; power: string } | { root: Atom[] };
export type Expression = { source: string; atoms: Atom[] };
const digits = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const power = String.raw`(?:\^(?:\{[+\-−]?[a-zA-Z0-9]{1,6}\}|\([+\-−]?\d{1,5}\)|[+\-−]?(?:\d{1,5}|[a-zA-Z]))|[⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]{1,5})`;
const value = String.raw`(?:\d+(?:\.\d+)?[a-zA-Z]?|[a-zA-Z])`;
const group = String.raw`(?:\([a-zA-Z0-9 .+−*/^\-]{1,40}\))`;
const root = String.raw`(?:(?:\\?sqrt|√)\s*(?:\([a-zA-Z0-9 .+−*/^\-]{1,40}\)|\{[a-zA-Z0-9 .+−*/^\-]{1,40}\})|√(?:\d+(?:\.\d+)?|[a-zA-Z]))`;
const frac = String.raw`(?:\\frac\{\d{1,5}\}\{[1-9]\d{0,4}\}|\d{1,5}[⁄/][1-9]\d{0,4})`;
const operand =
  "(?:" +
  root +
  "|" +
  frac +
  "|(?:" +
  group +
  "|" +
  value +
  ")(?:" +
  power +
  ")?)";
const op = String.raw`(?:<=|>=|!=|[=<>≤≥≠+×÷*−\-±])`;
const equation =
  operand + "(?:[ \\t]*" + op + "[ \\t]*[−-]?" + operand + "){0,14}";
const pattern = new RegExp(
  String.raw`(?<![\p{L}\p{N}_/.])` +
    "(?:" +
    equation +
    ")" +
    String.raw`(?![\p{L}\p{N}_/]|[.]\d)`,
  "gu",
);
const symbols: Record<string, string> = {
  "*": "×",
  "-": "−",
  "<=": "≤",
  ">=": "≥",
  "!=": "≠",
};
function parseAtom(s: string): Atom[] {
  if (s.startsWith("(") && s.endsWith(")"))
    return ["(", ...parts(s.slice(1, -1)), ")"];
  if (/^(?:√|\\?sqrt)/.test(s)) {
    const inside = s
      .replace(/^(?:√|\\?sqrt)\s*/, "")
      .replace(/^[({]|[)}]$/g, "");
    return [{ root: parts(inside) }];
  }
  const f = s.replace(/^\\frac\{(\d+)\}\{(\d+)\}$/, "$1/$2");
  if (new RegExp("^" + frac + "$").test(s)) return fractionRuns(f);
  const match = s.match(new RegExp("(" + power + ")$"));
  if (!match) {
    const term = s.match(/^(\d+(?:\.\d+)?)([a-zA-Z])$/);
    return term ? [term[1], term[2]] : [s];
  }
  const exp = match[0]
    .replace(/[{}()^]/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => String(digits.indexOf(d)))
    .replace(/[⁻-]/g, "−")
    .replace("⁺", "+");
  const base = s.slice(0, -match[0].length);
  const coefficient = base.match(/^(\d+(?:\.\d+)?)([a-zA-Z])$/);
  return coefficient
    ? [coefficient[1], { base: coefficient[2], power: exp }]
    : [{ base, power: exp }];
}
function parts(s: string): Atom[] {
  const tokens = new RegExp(operand + "|" + op + "|\\S", "gu");
  return Array.from(s.matchAll(tokens)).flatMap(([v]) =>
    new RegExp("^" + op + "$").test(v)
      ? [" " + (symbols[v] ?? v) + " "]
      : parseAtom(v),
  );
}
export function mathRuns(text: string): (string | Expression)[] {
  const out: (string | Expression)[] = [];
  let offset = 0;
  for (const m of text.matchAll(pattern)) {
    const s = m[0];
    if (!/[⁄/^√⁰¹²³⁴⁵⁶⁷⁸⁹=<>≤≥≠×÷*+±]|\\frac|sqrt/.test(s)) continue;
    if (
      s.includes("/") &&
      fractionRuns(s).every((x) => typeof x === "string") &&
      !/[=^√]|sqrt/.test(s)
    )
      continue;
    if (s.startsWith("(") && /[a-zA-Z]{2,}/.test(s)) continue;
    const atoms = parts(s);
    if (atoms.length === 1 && typeof atoms[0] === "string") continue;
    let start = m.index,
      end = start + s.length;
    if (text[start - 1] === "$" && text[end] === "$") {
      start--;
      end++;
    } else if (
      text.slice(Math.max(0, start - 2), start) === "\\(" &&
      text.slice(end, end + 2) === "\\)"
    ) {
      start -= 2;
      end += 2;
    }
    if (start > offset) out.push(text.slice(offset, start));
    out.push({ source: s, atoms });
    offset = end;
  }
  if (offset < text.length || !out.length) out.push(text.slice(offset));
  return out;
}
