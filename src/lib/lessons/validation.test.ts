import { describe, expect, it } from "vitest";
import { createMockLesson } from "./mock-provider";
import { validateGeneratedLesson } from "./validation";
import { lessonSourceSchema } from "@/schemas/lesson";

const source = lessonSourceSchema.parse({
  subject: "Swedish",
  gradeLevel: "Ages 10–12",
  topic: "Local stories",
  durationMinutes: 60,
  teachingStyle: "balanced",
});

describe("generated lesson quality gates", () => {
  it("checks a benchmark claim against the two exit fractions", () => {
    const lesson = createMockLesson(source);
    const brief = { ...source, topic: "Fractions" };
    lesson.closingActivity.activity =
      "Compare 3/7 and 4/9? 3/7 is closer to 1/2.";
    expect(() => validateGeneratedLesson(lesson, brief)).toThrow(
      "benchmark distances",
    );
    lesson.closingActivity.activity =
      "Compare 3/7 and 4/9? 4/9 is closer to 1/2.";
    expect(validateGeneratedLesson(lesson, brief)).toEqual(lesson);
  });
  it("checks contiguous ranges even when their overall span is correct", () => {
    const lesson = createMockLesson(source);
    lesson.mainActivity.steps = [
      "0–5 min | Read",
      "4–" + lesson.mainActivity.durationMinutes + " min | Retell",
    ];
    expect(() => validateGeneratedLesson(lesson, source)).toThrow("overlaps");
  });
  it("catches mismatched step totals and copied exit activities", () => {
    const lesson = createMockLesson(source);
    lesson.mainActivity.steps = [
      "2 min — Read together.",
      "3 minutes — Retell.",
    ];
    expect(() => validateGeneratedLesson(lesson, source)).toThrow(
      "Timed steps",
    );
    lesson.closingActivity.activity = lesson.warmUp.activity;
    expect(() => validateGeneratedLesson(lesson, source)).toThrow("fresh exit");
  });
  it("rejects a structurally valid lesson with incorrect timing", () => {
    const lesson = createMockLesson(source);
    expect(() =>
      validateGeneratedLesson(
        {
          ...lesson,
          mainActivity: { ...lesson.mainActivity, durationMinutes: 30 },
        },
        source,
      ),
    ).toThrow("must total 60 minutes");
  });
  it("rejects changed teaching parameters", () => {
    expect(() =>
      validateGeneratedLesson(
        {
          ...createMockLesson(source),
          subject: "Mathematics",
          gradeLevel: "Grade 1",
          durationMinutes: 45,
        },
        source,
      ),
    ).toThrow("durationMinutes must be 60");
  });
  it("accepts optional teacher context and legacy requests", () => {
    expect(
      lessonSourceSchema.parse({
        ...source,
        language: "Swedish",
        curriculum: "Lgr22",
        classSize: 26,
        availableMaterials: "Paper",
        additionalInstructions: "Outdoor activity",
      }),
    ).toMatchObject({ language: "Swedish", classSize: 26 });
    expect(
      validateGeneratedLesson(createMockLesson(source), source).subject,
    ).toBe("Swedish");
  });
  it("handles maximum accepted brief lengths in the deterministic provider", () => {
    const brief = {
      ...source,
      topic: "T".repeat(240),
      objectives: "O".repeat(2000),
      standards: "S".repeat(1000),
      durationMinutes: 240,
    };
    const lesson = validateGeneratedLesson(createMockLesson(brief), brief);
    expect(lesson.title.length).toBeLessThanOrEqual(160);
    expect(lesson.objectives.join("")).toHaveLength(2000);
    expect(lesson.standards.join("")).toHaveLength(1000);
  });
});
