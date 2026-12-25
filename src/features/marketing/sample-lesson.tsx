"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sampleLesson as lesson } from "./home-copy";

function Strips({ filled = false }: { filled?: boolean }) {
  return (
    <div className="grid gap-3" aria-hidden="true">
      {[3, 4].map((count) => (
        <div key={count} className="flex gap-1">
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              className={`grid h-10 flex-1 place-items-center rounded-md text-xl font-bold print:border print:border-black ${i === 0 && filled ? (count === 3 ? "bg-accent" : "bg-apricot") : "bg-cream"}`}
            >
              {filled && i === 0 && (count === 3 ? "⅓" : "¼")}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

const formats = ["Slides", "Lesson plan", "Worksheet"] as const;
type Format = (typeof formats)[number];

function LessonPage({ format, index }: { format: Format; index: number }) {
  const { slides, plan, worksheet } = lesson;
  const slide = slides[index];
  if (format === "Lesson plan")
    return (
      <>
        <h3>{plan.title}</h3>
        <p>{plan.materials}</p>
        {plan.steps.map(([time, step]) => (
          <p key={time}>
            <strong>{time}</strong> {step}
          </p>
        ))}
      </>
    );
  if (format === "Worksheet")
    return (
      <>
        <h3>{worksheet.title}</h3>
        <p className="hidden print:block">Name __________________________</p>
        <p>1. {worksheet.instruction}</p>
        <Strips />
        {worksheet.questions.map((q, i) => (
          <p
            key={q}
            className="border-b border-dotted border-current pb-10 print:pb-32"
          >
            {i + 2}. {q}
          </p>
        ))}
      </>
    );
  return (
    <>
      <h3>{slide.title}</h3>
      {slide.text && <p>{slide.text}</p>}
      {slide.diagram && <Strips filled={slide.diagram === "filled"} />}
      {slide.prompt && <p>{slide.prompt}</p>}
    </>
  );
}

export function SampleLesson() {
  const [format, setFormat] = useState<Format>("Slides");
  const [index, setIndex] = useState(0);
  const slides = format === "Slides";
  return (
    <section
      id="sample"
      aria-labelledby="sample-title"
      className="bg-wine text-cream scroll-mt-16 print:bg-white print:text-black"
    >
      <div className="story-pair lg:grid-cols-[1fr_1.3fr] print:block print:w-full print:py-0">
        <div className="print:hidden">
          <p className="story-label text-apricot">{lesson.label}</p>
          <h2 className="story-heading" id="sample-title">
            {lesson.title}
          </h2>
          <p className="my-5 leading-relaxed lg:text-lg">{lesson.intro}</p>
          <div
            role="group"
            aria-label="Lesson format"
            className="flex flex-wrap gap-1"
          >
            {formats.map((item) => (
              <Button
                key={item}
                aria-pressed={format === item}
                onClick={() => setFormat(item)}
                size="sm"
                variant="ghost"
                className="text-cream aria-pressed:bg-apricot aria-pressed:text-wine rounded-full px-2 hover:bg-white/15 sm:px-4"
              >
                {item}
              </Button>
            ))}
          </div>
        </div>
        <div className="min-w-0">
          <div
            aria-live="polite"
            aria-atomic="true"
            className="bg-sage text-ink grid min-h-80 content-center rounded-3xl p-6 shadow-[6px_6px_var(--terracotta)] sm:p-9 print:hidden"
          >
            <div className="lesson-page" key={format + index}>
              <LessonPage format={format} index={index} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-1 text-sm print:hidden">
            {slides && (
              <div className="flex items-center gap-1">
                <Button
                  variant="inverse"
                  size="icon"
                  aria-label="Previous slide"
                  disabled={!index}
                  onClick={() => setIndex(index - 1)}
                >
                  <ArrowLeft />
                </Button>
                <span className="px-2">
                  {index + 1} / {lesson.slides.length}
                </span>
                <Button
                  variant="inverse"
                  size="icon"
                  aria-label="Next slide"
                  disabled={index === lesson.slides.length - 1}
                  onClick={() => setIndex(index + 1)}
                >
                  <ArrowRight />
                </Button>
              </div>
            )}
            <Button
              variant="ghost"
              className="text-cream px-2 underline underline-offset-4 hover:bg-white/10"
              onClick={() => window.print()}
            >
              <Printer /> Print {format.toLowerCase()}
            </Button>
          </div>
          <div className="hidden print:block">
            {(slides ? lesson.slides : [lesson.slides[0]]).map((slide, i) => (
              <div
                className="lesson-page break-inside-avoid py-5"
                key={slide.title}
              >
                <LessonPage format={format} index={i} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
