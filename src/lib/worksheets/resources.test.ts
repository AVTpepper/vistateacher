// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  worksheetSourceSchema,
  generatedWorksheetSchema,
} from "@/schemas/worksheet";
import { createMockWorksheet } from "./mock-provider";
import {
  validateGeneratedWorksheet,
  validateWorksheetContent,
} from "./validation";
import { worksheetDocument } from "./document";
import { visualRows, cellWidth } from "@/lib/documents/visual";
import { createTeachingDocx } from "@/lib/documents/docx";
import { createTeachingPdf } from "@/lib/documents/pdf";
import { prepareWorksheetResponse } from "./provider";
import { createMockLesson } from "../lessons/mock-provider";
import type { Visual } from "@/schemas/visual";
const brief = worksheetSourceSchema.parse({
  subject: "Science",
  gradeLevel: "Grade 7",
  topic: "Plant growth",
  language: "English",
  difficulty: "core",
  questionCounts: {
    shortAnswer: 1,
    extendedResponse: 0,
    trueFalse: 1,
    matching: 0,
    fillInBlank: 0,
    multipleChoice: 0,
  },
});
const base = { questionId: "q-1", caption: "Use the model." };
const cases: [string, string, Visual][] = [
  ["Math", "Grade 3", { ...base, kind: "strips", parts: [3, 6] }],
  [
    "Math",
    "Grade 6",
    { ...base, kind: "numberLine", start: -10, end: 10, intervals: 10 },
  ],
  [
    "Science",
    "Grade 7",
    {
      ...base,
      kind: "barChart",
      bars: [
        { label: "Light", value: 12 },
        { label: "Dark", value: 3 },
      ],
    },
  ],
  [
    "History",
    "Grade 10",
    {
      ...base,
      kind: "table",
      headers: ["Year", "Event"],
      rows: [{ cells: ["1903", "First flight"] }],
    },
  ],
  [
    "Reading",
    "Grade 2",
    { ...base, kind: "sequence", steps: ["First", "", "Last"] },
  ],
];
describe("reusable classroom resources", () => {
  it("rejects incorrect inequalities, contradictory scenarios and copied exit examples", () => {
    const math = {
      ...brief,
      subject: "Mathematics",
      topic: "Comparing fractions",
    };
    const w = createMockWorksheet(math);
    const a = w.answerKey[0];
    if (a.type !== "shortAnswer") throw Error();
    a.modelAnswer = "5/6 > 7/8.";
    expect(() => validateGeneratedWorksheet(w, math)).toThrow(
      "fraction comparison",
    );
    a.modelAnswer = "5/6 < 7/8.";
    w.questions[0].prompt =
      "They read the same number of pages in books of equal length, 2/3 and 3/5. Compare.";
    expect(() => validateGeneratedWorksheet(w, math)).toThrow("Conflicting");
    w.questions[0].prompt = "Compare 5/6 and 7/8.";
    const lesson = createMockLesson({
      ...math,
      durationMinutes: 45,
      teachingStyle: "balanced",
    });
    lesson.closingActivity.activity = "Which is greater, 7/8 or 5/6?";
    expect(() => validateGeneratedWorksheet(w, math, lesson)).toThrow(
      "fresh comparison",
    );
    expect(validateGeneratedWorksheet(w, math)).toEqual(w);
    w.visuals = [
      { ...base, kind: "strips", caption: "Shade to", parts: [6, 8] },
    ];
    expect(() => validateGeneratedWorksheet(w, math)).toThrow("caption");
  });
  it.each(cases)(
    "renders %s %s with a linked student visual",
    async (subject, gradeLevel, v) => {
      const source = { ...brief, subject, gradeLevel };
      const content = createMockWorksheet(source);
      content.visuals = [v];
      content.questions.reverse();
      const doc = worksheetDocument(
        validateGeneratedWorksheet(content, source),
        "student",
      );
      expect(doc.sections[2][2]).toEqual(v);
      expect(doc.sections[1][2]).toBeUndefined();
      expect(JSON.stringify(doc)).not.toContain("answerKey");
      for (const row of visualRows(v))
        expect(row.reduce((sum, c) => sum + cellWidth(c, row), 0)).toBeCloseTo(
          1,
        );
      expect((await createTeachingDocx(doc)).length).toBeGreaterThan(1000);
      expect((await createTeachingPdf(doc)).length).toBeGreaterThan(1000);
    },
    15000,
  );
  it("allows older work and rejects incomplete generated true/false claims and keys", () => {
    const w = createMockWorksheet(brief);
    const a = w.answerKey[1];
    if (a.type !== "trueFalse") throw Error();
    w.questions[1].prompt =
      "For each statement, mark True or False. The fractions refer to same-sized wholes.";
    expect(validateWorksheetContent(w)).toEqual(w);
    expect(() => validateGeneratedWorksheet(w, brief)).toThrow("statement");
    w.questions[1].prompt = "All plants grow at the same rate.";
    a.explanation =
      "The prompt needs the statements to be marked, but no statements were supplied.";
    expect(() => validateGeneratedWorksheet(w, brief)).toThrow(
      "missing content",
    );
  });
  it("rejects orphan, duplicate and malformed visuals and missing diagrams", () => {
    const w = createMockWorksheet(brief);
    for (const visuals of [
      [{ ...cases[0][2], questionId: "gone" }],
      [cases[0][2], cases[1][2]],
      [
        {
          ...base,
          kind: "table",
          headers: ["A", "B"],
          rows: [{ cells: ["1", "2", "3"] }],
        },
      ],
      [{ ...base, kind: "numberLine", start: 3, end: 1, intervals: 3 }],
    ])
      expect(() => validateWorksheetContent({ ...w, visuals })).toThrow();
    w.questions[0].prompt = "Use the graph below to compare growth.";
    expect(() => validateGeneratedWorksheet(w, brief)).toThrow("visual");
  });
  it("uses a strict generation schema with an explicit graphics choice", () => {
    vi.stubEnv("AI_PROVIDER", "OPENAI");
    vi.stubEnv("OPENAI_PROJECT_ID", "proj_test");
    vi.stubEnv("OPENAI_BUDGET_EPOCH", "test");
    vi.stubEnv("OPENAI_API_KEY", "fake");
    vi.stubEnv("OPENAI_WORKSHEET_MODEL", "gpt-6-luna");
    try {
      const legacy = createMockWorksheet(brief);
      delete legacy.visuals;
      expect(validateWorksheetContent(legacy)).toEqual(legacy);
      expect(generatedWorksheetSchema.safeParse(legacy).success).toBe(false);
      const req = JSON.parse(prepareWorksheetResponse(brief)!.json);
      expect(req.text.format.schema.required).toContain("visuals");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
