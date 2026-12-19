import { z } from "zod";
import type { LessonPlanInput } from "@/schemas/lesson";

// These limits also bound the editable text returned by the PowerPoint exporter.
export const teachingSlideLimits = {
  deckTitle: 120,
  title: 80,
  bullet: 120,
  bullets: 6,
  notes: 2_000,
  slides: 20,
} as const;

// Disallow characters that cannot be represented in the PowerPoint XML.
const xmlText =
  /^[\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u;
const displayText = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(xmlText)
    .refine((value) => !/[\r\n\t]/.test(value), {
      message: "Use a single line of text.",
    });

const teachingSlideSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[\w-]{1,64}$/),
  title: displayText(teachingSlideLimits.title),
  bullets: z
    .array(displayText(teachingSlideLimits.bullet))
    .max(teachingSlideLimits.bullets),
  speakerNotes: z.string().trim().max(teachingSlideLimits.notes).regex(xmlText),
});

export const teachingDeckSchema = z
  .object({
    title: displayText(teachingSlideLimits.deckTitle),
    slides: z.array(teachingSlideSchema).min(1).max(teachingSlideLimits.slides),
  })
  .refine(
    ({ slides }) =>
      new Set(slides.map((slide) => slide.id)).size === slides.length,
    { path: ["slides"], message: "Slide IDs must be unique." },
  );

export type TeachingSlide = z.infer<typeof teachingSlideSchema>;
export type TeachingDeck = z.infer<typeof teachingDeckSchema>;

const privateCue =
  /\b(?:answer keys?|correct answers?|model answers?|worked solutions?|teacher (?:only|notes?)|do not show)\b|(?:https?:\/\/|www\.)/i;
const teacherInstruction =
  /\b(?:teacher|hand out|facilitate|circulate|assess|differentiat\w*|clarify misconceptions)\b/i;
const classroomVerb =
  /^(?:analy[sz]e|apply|ask|build|calculate|choose|classify|compare|complete|create|define|describe|discuss|draw|estimate|evaluate|explain|find|give|identify|investigate|justify|label|list|listen|match|measure|notice|observe|plan|predict|read|record|reflect|review|share|sketch|solve|sort|summari[sz]e|test|think|try|use|watch|write)\b/i;

function flatten(text: string): string {
  return [...text]
    .filter((character) => xmlText.test(character))
    .join("")
    .replace(/\s+/gu, " ")
    .trim();
}

function bounded(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const prefix = text.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/u, "");
  const boundary = prefix.lastIndexOf(" ");
  return `${boundary > limit * 0.6 ? prefix.slice(0, boundary) : prefix}…`;
}

/**
 * Reuse concise, recognizable learner instructions. Teacher prose or prompts
 * that cannot be extracted confidently stay in private notes. This filter is
 * not a substitute for teacher review of arbitrary text in the saved plan.
 */
function learnerTask(value: string): string | undefined {
  const clean = flatten(value);
  if (!clean || privateCue.test(clean)) return;
  const candidate = clean
    .replace(
      /^(?:ask|have|invite|encourage)\s+(?:the\s+)?(?:students|learners|pairs|groups|the class)\s+to\s+/i,
      "",
    )
    .replace(
      /^(?:have|let)\s+(?:the\s+)?(?:students|learners|pairs|groups)\s+/i,
      "",
    )
    .replace(/^(?:students|learners|pairs|groups)\s+(?:will\s+)?/i, "");
  if (
    !classroomVerb.test(candidate) ||
    teacherInstruction.test(candidate) ||
    candidate.length > teachingSlideLimits.bullet
  )
    return;
  return candidate.charAt(0).toUpperCase() + candidate.slice(1);
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += size)
    result.push(items.slice(start, start + size));
  return result;
}

const warmUpPrompt =
  "What do you already know, and what do you wonder? Share one idea.";
const practicePrompts = [
  "Follow the next direction from your teacher and show your thinking.",
  "Compare your work with the goal. What could you explain more clearly?",
  "Try the next example. Record the steps or evidence you used.",
] as const;
const exitPrompt =
  "Write one thing you learned and one question you still have.";

// Generated offline from the saved plan. This function never consumes any
// worksheet, answer key, reference upload, assessment text or account metadata.
export function createTeachingSlides(content: LessonPlanInput): TeachingDeck {
  const sourceTitle = flatten(content.title);
  const title =
    sourceTitle && !privateCue.test(sourceTitle)
      ? sourceTitle
      : "Teaching slides";
  const slides: TeachingSlide[] = [];
  function add(
    id: string,
    title: string,
    bullets: string[],
    notes: string[] = [],
  ) {
    slides.push({
      id,
      title,
      bullets,
      speakerNotes: bounded(notes.join("\n").trim(), teachingSlideLimits.notes),
    });
  }

  add("lesson-title", bounded(title, teachingSlideLimits.title), [
    "Get ready to learn.",
  ]);
  const goals = content.objectives
    .map(flatten)
    .filter((goal) => goal && !privateCue.test(goal));
  const readableGoals = goals
    .map((goal) =>
      goal.replace(
        /^(?:students|learners)\s+(?:will be able to|will|can)\s+/i,
        "",
      ),
    )
    .filter(Boolean)
    .map((goal) =>
      bounded(
        goal.charAt(0).toUpperCase() + goal.slice(1),
        teachingSlideLimits.bullet,
      ),
    );
  const goalPages = chunks(readableGoals, 4);
  if (goalPages.length === 0)
    goalPages.push(["Listen for today’s learning goal."]);
  goalPages.forEach((items, index) =>
    add(
      `goals-${index + 1}`,
      goalPages.length > 1 ? `Learning goals · ${index + 1}` : "Learning goals",
      items,
    ),
  );

  add(
    "warm-up",
    "Warm-up",
    [learnerTask(content.warmUp.activity) ?? warmUpPrompt],
    [
      `Suggested time: ${content.warmUp.durationMinutes} min.`,
      flatten(content.warmUp.activity),
    ],
  );

  const steps = chunks(content.mainActivity.steps, 3);
  steps.forEach((items, index) => {
    const tasks = items
      .map(learnerTask)
      .filter((task): task is string => task !== undefined);
    const needsTeacherDirection = tasks.length < items.length;
    const supplies =
      index === 0
        ? content.materials
            .map(flatten)
            .filter((item) =>
              /^(?:pencils?|pens?|rulers?|calculators?|student notebooks?|notebooks?|graph paper|scrap paper|paper|whiteboards?|markers?)$/i.test(
                item,
              ),
            )
            .slice(0, 4)
        : [];
    const bullets = [
      ...(supplies.length > 0 ? [`Get ready: ${supplies.join(", ")}.`] : []),
      ...tasks,
      ...(needsTeacherDirection || tasks.length === 0
        ? [practicePrompts[index % practicePrompts.length]]
        : []),
    ];
    add(
      `practice-${index + 1}`,
      steps.length > 1 ? `Practice · ${index + 1}` : "Practice",
      bullets,
      [
        ...(index === 0
          ? [
              `Suggested time for practice: ${content.mainActivity.durationMinutes} min.`,
              flatten(content.mainActivity.description),
            ]
          : []),
        ...items.map(flatten),
      ],
    );
  });

  add(
    "exit",
    "Check your understanding",
    [learnerTask(content.closingActivity.activity) ?? exitPrompt],
    [
      `Suggested time: ${content.closingActivity.durationMinutes} min.`,
      flatten(content.closingActivity.activity),
    ],
  );

  return teachingDeckSchema.parse({
    title: bounded(title, teachingSlideLimits.deckTitle),
    slides,
  });
}
