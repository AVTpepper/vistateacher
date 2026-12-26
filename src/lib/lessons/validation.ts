import { lessonPlanSchema, type LessonSourceInput } from "@/schemas/lesson";
import { checkExitTask } from "@/lib/ai/comparisons";

/** Validate the teaching brief as well as the shape of the model response. */
export function validateGeneratedLesson(
  value: unknown,
  source: LessonSourceInput,
) {
  const lesson = lessonPlanSchema.parse(value);
  const scheduled =
    lesson.warmUp.durationMinutes +
    lesson.mainActivity.durationMinutes +
    lesson.closingActivity.durationMinutes;
  const errors: string[] = [];
  if (scheduled !== source.durationMinutes)
    errors.push(
      `Activity durations total ${scheduled}; they must total ${source.durationMinutes} minutes.`,
    );
  if (lesson.durationMinutes !== source.durationMinutes)
    errors.push(`durationMinutes must be ${source.durationMinutes}.`);
  if (lesson.subject !== source.subject)
    errors.push(`subject must be ${JSON.stringify(source.subject)}.`);
  if (lesson.gradeLevel !== source.gradeLevel)
    errors.push(`gradeLevel must be ${JSON.stringify(source.gradeLevel)}.`);
  const ranges = lesson.mainActivity.steps.map((step) =>
    step.match(/^\s*(\d+)\s*[-–—]\s*(\d+)\s*(?:min(?:ute)?s?\b|:)/i),
  );
  if (ranges.length && ranges.every(Boolean)) {
    const start = Number(ranges[0]?.[1]);
    if (
      ranges.some(
        (m, i) =>
          Number(m?.[2]) <= Number(m?.[1]) ||
          (i > 0 && Number(m?.[1]) !== Number(ranges[i - 1]?.[2])),
      ) ||
      Number(ranges.at(-1)?.[2]) - start !== lesson.mainActivity.durationMinutes
    )
      errors.push(
        "Check step ranges for gaps, overlaps and the main activity duration.",
      );
  }
  const times = lesson.mainActivity.steps.map((step) =>
    step.match(/^\s*(\d+)\s*(?:min(?:ute)?s?)\b/i),
  );
  if (
    times.length &&
    times.every(Boolean) &&
    times.reduce((sum, m) => sum + Number(m?.[1]), 0) !==
      lesson.mainActivity.durationMinutes
  )
    errors.push("Timed steps must add up to the main activity duration.");
  if (lesson.warmUp.activity.trim() === lesson.closingActivity.activity.trim())
    errors.push("Use a fresh exit task.");
  if (
    lesson.mainActivity.steps.some((step) =>
      /\?\s*correction\s*:|\b(?:oops|sorry|wait),?\s+(?:use|instead|that)/i.test(
        step,
      ),
    )
  )
    errors.push("Resolve drafting notes in the worked example.");
  if (/fraction/i.test(source.topic))
    checkExitTask(lesson.closingActivity.activity);
  if (errors.length) throw new Error(errors.join(" "));
  return lesson;
}
