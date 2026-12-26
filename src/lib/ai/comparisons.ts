import type { LessonPlanInput } from "@/schemas/lesson";
import type { WorksheetContent } from "@/schemas/worksheet";

// Only interpret simple positive fractions. Do not treat dates, mixed numbers,
// signed values or parts of longer expressions as isolated comparisons.
const literal = String.raw`(?<![\d/.-])(?<!\d )(\d{1,5})\s*\/\s*([1-9]\d{0,4})(?![\d/])`;
function fractions(text: string) {
  return Array.from(
    text.matchAll(new RegExp(literal, "gu")),
    (m) => [Number(m[1]), Number(m[2])] as const,
  );
}
function pair(text: string) {
  const values = fractions(text);
  return values.length === 2
    ? values
        .map((v) => v.join("/"))
        .sort()
        .join(" and ")
    : undefined;
}
export function usedPairs(lesson?: LessonPlanInput) {
  const pairs = new Set<string>();
  if (lesson)
    for (const task of [
      lesson.warmUp.activity,
      ...lesson.mainActivity.steps,
      lesson.closingActivity.activity,
    ]) {
      for (const sentence of task.split(/[.!?;。！？\n]/u)) {
        const p = pair(sentence);
        if (p) pairs.add(p);
      }
    }
  return pairs;
}
export function checkComparisons(
  content: WorksheetContent,
  lesson?: LessonPlanInput,
) {
  const used = usedPairs(lesson);
  for (const q of content.questions) {
    const values = fractions(q.prompt);
    const p = pair(q.prompt);
    if (p && used.has(p))
      throw Error("Choose a fresh comparison for " + q.id + ".");
    if (values.length === 2) {
      const [[a, b], [c, d]] = values;
      if (
        a * d !== b * c &&
        /same (?:number of (?:pages|items|pieces)|amount|quantity)/i.test(
          q.prompt,
        ) &&
        /(?:equal length|same length|equal-sized|same-sized|equal size|same size)/i.test(
          q.prompt,
        )
      )
        throw Error("Conflicting quantities in " + q.id + ".");
    }
    const answer = content.answerKey.find((a) => a.questionId === q.id)!;
    const model =
      answer.type === "shortAnswer"
        ? answer.modelAnswer
        : answer.type === "extendedResponse"
          ? answer.exampleResponse
          : "";
    checkModel(model, q.id);
    if (
      q.type === "multipleChoice" &&
      answer.type === "multipleChoice" &&
      /which comparison is correct|correctly compares/i.test(q.prompt)
    ) {
      const choice = q.options.find((o) => o.id === answer.correctOptionId);
      if (choice) checkModel(choice.text, q.id);
    }
  }
}

function checkModel(model: string, id: string) {
  if (/\bcorrection\s*:/i.test(model))
    throw Error("Give one final answer in " + id + ".");
  for (const match of model.matchAll(
    new RegExp(
      literal + String.raw`\s*([<>=])\s*` + literal + "(?!\\s*[+*/−-])",
      "gu",
    ),
  )) {
    if (/[+*/−-]\s*$/.test(model.slice(0, match.index))) continue;
    const [, a, b, op, c, d] = match;
    const diff = Number(a) * Number(d) - Number(b) * Number(c);
    if ((diff < 0 ? "<" : diff > 0 ? ">" : "=") !== op)
      throw Error("Check the fraction comparison in " + id + ".");
  }
}

export function checkExitTask(text: string) {
  const [question, ...rest] = text.split(/[?？]/u);
  const pairValues = fractions(question);
  if (pairValues.length !== 2 || !rest.length) return;
  const explanation = rest.join(" ");
  const [[a, b], [c, d]] = pairValues;
  for (const m of explanation.matchAll(
    new RegExp(literal + String.raw`\s+is closer to\s+` + literal, "giu"),
  )) {
    const [, n, k, x, y] = m.map(Number);
    const left = Math.abs(a * y - b * x) * d;
    const right = Math.abs(c * y - d * x) * b;
    if (
      (n * b === a * k && left >= right) ||
      (n * d === c * k && right >= left)
    )
      throw Error("Check the exit task benchmark distances.");
  }
}
