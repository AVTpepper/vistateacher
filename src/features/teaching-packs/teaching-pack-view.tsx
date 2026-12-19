import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  LockKeyhole,
  Plus,
  Presentation,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { LessonContentPreview } from "@/features/lessons/lesson-content-preview";
import type { getTeachingPack } from "@/lib/teaching-packs/server";

export function TeachingPackView({
  lesson,
  worksheets,
}: Awaited<ReturnType<typeof getTeachingPack>>) {
  const lessonId = encodeURIComponent(lesson.id);
  const lessonPath = `/ai-lessons?lesson=${lessonId}`;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Button asChild variant="ghost" className="-ml-3">
        <Link href={lessonPath}>
          <ArrowLeft aria-hidden="true" />
          Lesson Builder
        </Link>
      </Button>
      <header className="surface-card space-y-3 p-5 break-words sm:p-6">
        <p className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
          <LockKeyhole className="size-4" aria-hidden="true" />
          Private to you
        </p>
        <h1 className="font-serif text-3xl">Teaching Pack</h1>
        <p className="text-lg font-semibold">{lesson.title}</p>
        <p className="text-muted-foreground text-sm">
          Your saved lesson, classroom slides, linked worksheets, and separate
          teacher answer keys.
        </p>
      </header>

      <section
        aria-labelledby="pack-plan-heading"
        className="surface-card space-y-3 p-5 break-words sm:p-6"
      >
        <h2 id="pack-plan-heading" className="font-serif text-2xl">
          Lesson plan
        </h2>
        <p className="text-muted-foreground text-sm">
          Current lesson version {lesson.currentVersion}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={lessonPath}>
              Edit or export lesson <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <details className="border-border rounded-lg border px-3">
          <summary className="focus-visible:ring-ring min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none">
            Preview lesson plan
          </summary>
          <div className="pb-4">
            <LessonContentPreview content={lesson.content} />
          </div>
        </details>
      </section>

      <section
        aria-labelledby="pack-slides-heading"
        className="surface-card space-y-3 p-5 break-words sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="pack-slides-heading" className="font-serif text-2xl">
              Slides
            </h2>
            <p className="text-muted-foreground text-sm">
              Build and edit a private classroom deck from this lesson. Download
              it as a PowerPoint without your speaker notes.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={`/ai-lessons/${lessonId}/pack/slides`} prefetch={false}>
              <Presentation aria-hidden="true" /> Open slides
            </Link>
          </Button>
        </div>
      </section>

      <section
        aria-labelledby="pack-worksheets-heading"
        className="surface-card space-y-4 p-5 break-words sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="pack-worksheets-heading" className="font-serif text-2xl">
              Worksheets and answer keys
            </h2>
            <p className="text-muted-foreground text-sm">
              Only worksheets based on this saved lesson appear here.
            </p>
          </div>
          <Button asChild>
            <Link
              href={`/worksheets/new?lesson=${lessonId}&from=pack`}
              prefetch={false}
            >
              <Plus aria-hidden="true" /> Create worksheet
            </Link>
          </Button>
        </div>
        {worksheets.length === 0 ? (
          <p className="bg-muted text-muted-foreground rounded-lg p-4 text-sm">
            No linked worksheets yet. A worksheet created from this lesson will
            appear here with its own answer key.
          </p>
        ) : (
          <ul className="space-y-3" aria-label="Linked worksheets">
            {worksheets.map((worksheet) => {
              const worksheetPath = `/worksheets/${encodeURIComponent(worksheet.id)}`;
              return (
                <li
                  key={worksheet.id}
                  className="border-border space-y-3 rounded-xl border p-4"
                >
                  <div className="space-y-1">
                    <h3 className="font-semibold">{worksheet.title}</h3>
                    <p className="text-muted-foreground text-sm">
                      Worksheet version {worksheet.currentVersion} · Based on
                      lesson version {worksheet.sourceVersion}
                    </p>
                    {worksheet.sourceVersion < lesson.currentVersion && (
                      <p className="bg-muted rounded-lg px-3 py-2 text-sm">
                        This worksheet uses an older lesson version. Review it
                        before teaching; it has not been changed automatically.
                      </p>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="border-border space-y-2 rounded-lg border p-3">
                      <p className="text-sm font-semibold">Student worksheet</p>
                      <p className="text-muted-foreground text-sm">
                        Questions only
                      </p>
                      <Button asChild variant="outline" className="w-full">
                        <Link
                          href={`${worksheetPath}?from=pack`}
                          prefetch={false}
                        >
                          <FileText aria-hidden="true" /> Open worksheet
                        </Link>
                      </Button>
                    </div>
                    <div className="border-border space-y-2 rounded-lg border p-3">
                      <p className="text-sm font-semibold">
                        Teacher answer key
                      </p>
                      <p className="text-muted-foreground text-sm">
                        For your use only
                      </p>
                      <Button asChild variant="outline" className="w-full">
                        <Link
                          href={`${worksheetPath}?view=answer-key&from=pack`}
                          prefetch={false}
                        >
                          <LockKeyhole aria-hidden="true" /> Open answer key
                        </Link>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
