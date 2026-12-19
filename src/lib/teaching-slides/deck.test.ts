import { describe, expect, it } from "vitest";
import type { LessonPlanInput } from "@/schemas/lesson";
import { createTeachingSlides, teachingDeckSchema } from "./deck";

const lesson: LessonPlanInput = {
  title: "Supply chains & markets",
  subject: "Social studies",
  gradeLevel: "6",
  durationMinutes: 45,
  objectives: [
    "Students will be able to map a supply chain.",
    "Explain how supply changes can affect buyers.",
  ],
  materials: ["Rulers", "Paper", "Teacher notes", "An answer key"],
  warmUp: {
    durationMinutes: 8,
    activity:
      "Ask students to list the stops a sweater might make on its way to a shop.",
  },
  mainActivity: {
    durationMinutes: 30,
    description: "PRIVATE_TEACHER_EXAMPLE: give the worked solution.",
    steps: [
      "Have pairs draw a supply chain for a product they use.",
      "Correct answer: PRIVATE_WORKED_SOLUTION.",
      "Ask students to compare two possible routes.",
      "Circulate and provide support to targeted students.",
    ],
  },
  closingActivity: {
    durationMinutes: 7,
    activity: "Students write one way a delay can change a supply chain.",
  },
  assessment: "ASSESSMENT_SECRET must never be copied into the deck.",
  differentiation: { supports: ["PRIVATE_SUPPORT"], extensions: [] },
  standards: [],
};

describe("createTeachingSlides", () => {
  it("generates a deterministic sequence of lessons without worksheet data or assessment answers", () => {
    const deck = createTeachingSlides(lesson);
    expect(createTeachingSlides(lesson)).toEqual(deck);
    expect(deck.slides.map(({ title }) => title)).toEqual([
      "Supply chains & markets",
      "Learning goals",
      "Warm-up",
      "Practice · 1",
      "Practice · 2",
      "Check your understanding",
    ]);
    expect(deck.slides[1].bullets).toContain("Map a supply chain.");
    expect(deck.slides[2].bullets).toContain(
      "List the stops a sweater might make on its way to a shop.",
    );
    expect(deck.slides[3].bullets).toContain("Get ready: Rulers, Paper.");
    expect(deck.slides[3].bullets).toContain(
      "Draw a supply chain for a product they use.",
    );
    expect(deck.slides.at(-1)?.bullets).toEqual([
      "Write one way a delay can change a supply chain.",
    ]);
    expect(deck.slides[3].speakerNotes).toContain("PRIVATE_WORKED_SOLUTION");
    expect(deck.slides[4].bullets[0]).toContain("Compare your work");
    const publicText = JSON.stringify(
      deck.slides.map(({ title, bullets }) => [title, bullets]),
    );
    expect(publicText).not.toContain("PRIVATE_");
    expect(JSON.stringify(deck)).not.toMatch(
      /ASSESSMENT_SECRET|PRIVATE_SUPPORT/,
    );
  });

  it("keeps oversized plans within limits and retains all sequence groups", () => {
    const deck = createTeachingSlides({
      ...lesson,
      title: "Long title ".repeat(14),
      objectives: Array.from(
        { length: 10 },
        (_, index) => `Explain idea ${index}: ${"and why ".repeat(33)}`,
      ),
      mainActivity: {
        ...lesson.mainActivity,
        steps: Array.from(
          { length: 20 },
          (_, index) => `Read section ${index + 1}.`,
        ),
      },
    });
    expect(teachingDeckSchema.parse(deck)).toEqual(deck);
    expect(
      deck.slides.find((slide) => slide.id === "practice-7")?.bullets,
    ).toContain("Read section 20.");
    expect(deck.slides.at(-1)?.id).toBe("exit");
  });
});

describe("teachingDeckSchema", () => {
  const slide = {
    id: "one",
    title: " Slide 1 ",
    bullets: [" Point "],
    speakerNotes: "",
  };
  const draft = { title: " Title ", slides: [slide] };

  it("trims text and permits empty bullets and teacher notes", () => {
    expect(teachingDeckSchema.parse(draft)).toEqual({
      title: "Title",
      slides: [{ ...slide, title: "Slide 1", bullets: ["Point"] }],
    });
    expect(
      teachingDeckSchema.safeParse({
        ...draft,
        slides: [{ ...slide, bullets: [] }],
      }).success,
    ).toBe(true);
  });

  it.each([
    { title: "", slides: [slide] },
    { title: "Deck", slides: [] },
    { title: "Deck", slides: [slide, slide] },
    { title: "Deck", slides: [{ ...slide, title: "x\u0000y" }] },
    { title: "Deck", slides: [{ ...slide, bullets: ["x\ny"] }] },
    { title: "Deck", slides: [{ ...slide, bullets: Array(7).fill("a") }] },
    { title: "Deck", slides: [{ ...slide, speakerNotes: undefined }] },
    {
      title: "Deck",
      slides: Array.from({ length: 21 }, (_, index) => ({
        ...slide,
        id: `slide-${index}`,
      })),
    },
  ])("rejects malformed or oversized decks (%#)", (deck) => {
    expect(teachingDeckSchema.safeParse(deck).success).toBe(false);
  });
});
