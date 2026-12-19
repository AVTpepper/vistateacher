"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  LockKeyhole,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { accountFetch } from "@/lib/auth/account-fetch";
import {
  teachingDeckSchema,
  teachingSlideLimits,
  type TeachingDeck,
  type TeachingSlide,
} from "@/lib/teaching-slides/deck";
import type { TeachingSlidesWorkspace } from "@/lib/teaching-slides/workspace";
import { cn } from "@/lib/utils";

type Props = {
  uid: string;
  lessonId: string;
  initialWorkspace: TeachingSlidesWorkspace;
};

export function TeachingSlidesEditor({
  uid,
  lessonId,
  initialWorkspace,
}: Props) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [draft, setDraft] = useState<TeachingDeck | null>(
    workspace.saved?.deck ?? null,
  );
  const [selectedId, setSelectedId] = useState(
    workspace.saved?.deck.slides[0]?.id ?? "",
  );
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(workspace.saved?.deck ?? null);
  const encoded = encodeURIComponent(lessonId);
  const apiPath = `/api/ai-lessons/${encoded}/slides`;
  const selectedIndex =
    draft?.slides.findIndex((slide) => slide.id === selectedId) ?? -1;
  const selected = draft?.slides[selectedIndex];

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function updateSlide(update: Partial<TeachingSlide>) {
    if (!draft || !selected) return;
    setDraft({
      ...draft,
      slides: draft.slides.map((slide) =>
        slide.id === selected.id ? { ...slide, ...update } : slide,
      ),
    });
  }

  function moveSlide(direction: -1 | 1) {
    if (!draft || !selected) return;
    const to = selectedIndex + direction;
    if (to < 0 || to >= draft.slides.length) return;
    const slides = [...draft.slides];
    slides.splice(selectedIndex, 1);
    slides.splice(to, 0, selected);
    setDraft({ ...draft, slides });
  }

  function addSlide() {
    if (!draft || draft.slides.length >= teachingSlideLimits.slides) return;
    const id = window.crypto.randomUUID();
    const slide = { id, title: "New slide", bullets: [], speakerNotes: "" };
    setDraft({ ...draft, slides: [...draft.slides, slide] });
    setSelectedId(id);
  }

  function removeSlide() {
    if (!draft || !selected || draft.slides.length <= 1) return;
    const slides = draft.slides.filter((slide) => slide.id !== selected.id);
    setDraft({ ...draft, slides });
    setSelectedId(slides[Math.min(selectedIndex, slides.length - 1)].id);
  }

  async function requestWorkspace(
    method: "GET" | "POST" | "PATCH",
    body?: unknown,
  ) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await accountFetch(uid, apiPath, {
        method,
        ...(body !== undefined
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      const result = await response.json();
      if (!response.ok) {
        setConflict(result.code === "slides-conflict");
        throw new Error(
          result.error ?? "Could not open your slides. Try again.",
        );
      }
      const next = result as TeachingSlidesWorkspace;
      const nextDeck = next.saved?.deck ?? null;
      setWorkspace(next);
      setDraft(nextDeck);
      setSelectedId(
        nextDeck?.slides.some((slide) => slide.id === selectedId)
          ? selectedId
          : (nextDeck?.slides[0]?.id ?? ""),
      );
      setConflict(false);
      if (method === "PATCH") setNotice("Slides saved.");
      if (method === "POST") setNotice("Slides created and saved.");
      if (method === "GET") setNotice("Latest saved slides loaded.");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  function save() {
    if (!workspace.saved || !draft) return;
    const invalidSlide = draft.slides.findIndex(
      (slide) =>
        !slide.title.trim() || slide.bullets.some((bullet) => !bullet.trim()),
    );
    if (!draft.title.trim()) {
      setError("Enter a deck title before saving.");
      return;
    }
    if (invalidSlide >= 0) {
      setSelectedId(draft.slides[invalidSlide].id);
      setError(
        `On slide ${invalidSlide + 1}, enter a title and fill in or remove any empty bullet points.`,
      );
      return;
    }
    const result = teachingDeckSchema.safeParse(draft);
    if (!result.success) {
      setError(
        "Review the slide text and stay within the limits shown before saving.",
      );
      return;
    }
    void requestWorkspace("PATCH", {
      revision: workspace.saved.revision,
      deck: result.data,
    });
  }

  async function download() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await accountFetch(uid, `${apiPath}/powerpoint`);
      if (!response.ok)
        throw new Error(
          "Could not download PowerPoint. Confirm you’re still signed in and try again.",
        );
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download =
        /filename="([^"]+)"/.exec(
          response.headers.get("Content-Disposition") ?? "",
        )?.[1] ?? "lesson-slides.pptx";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "PowerPoint download failed.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Button asChild variant="ghost" className="-ml-3">
        <Link
          href={`/ai-lessons/${encoded}/pack`}
          prefetch={false}
          onNavigate={(event) => {
            if (
              dirty &&
              !window.confirm("Leave without saving your slide edits?")
            )
              event.preventDefault();
          }}
        >
          <ArrowLeft aria-hidden="true" /> Teaching Pack
        </Link>
      </Button>
      <header className="surface-card space-y-3 p-5 break-words sm:p-6">
        <p className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
          <LockKeyhole className="size-4" aria-hidden="true" /> Private to you
        </p>
        <h1 className="font-serif text-3xl">Teaching Slides</h1>
        <p className="text-lg font-semibold">{workspace.lessonTitle}</p>
        <p className="text-muted-foreground text-sm">
          {workspace.saved
            ? `Based on lesson version ${workspace.saved.sourceVersion} · Current lesson version ${workspace.currentLessonVersion}`
            : `Current lesson version ${workspace.currentLessonVersion}`}
        </p>
      </header>
      {workspace.saved &&
        workspace.saved.sourceVersion < workspace.currentLessonVersion && (
          <p className="bg-muted text-foreground rounded-lg px-4 py-3 text-sm">
            This deck uses an older lesson version. Your slides have not
            changed. Review them before teaching.
          </p>
        )}
      <p className="sr-only" role="status">
        {notice}
      </p>
      {error && (
        <p
          role="alert"
          className="bg-muted text-foreground rounded-lg px-4 py-3 text-sm"
        >
          {error}
        </p>
      )}
      {conflict && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => {
            if (
              !dirty ||
              window.confirm(
                "Discard your unsaved edits and load the saved deck?",
              )
            )
              void requestWorkspace("GET");
          }}
        >
          Load latest saved deck
        </Button>
      )}
      {!draft || !selected ? (
        <section className="surface-card space-y-3 p-5 sm:p-6">
          <h2 className="font-serif text-2xl">Create your classroom deck</h2>
          <p className="text-muted-foreground text-sm">
            Turn the saved lesson into a starter deck. Review and edit the
            slides, then download an editable PowerPoint. This does not use an
            AI credit.
          </p>
          <Button
            type="button"
            disabled={pending || conflict}
            onClick={() =>
              void requestWorkspace("POST", {
                sourceVersion: workspace.currentLessonVersion,
              })
            }
          >
            <Plus aria-hidden="true" />{" "}
            {pending ? "Creating slides…" : "Create slides"}
          </Button>
        </section>
      ) : (
        <>
          <section
            aria-label="Deck controls"
            className="surface-card space-y-3 p-5 sm:p-6"
          >
            <div className="space-y-2">
              <Label htmlFor="slide-deck-title">Deck title</Label>
              <Input
                id="slide-deck-title"
                maxLength={teachingSlideLimits.deckTitle}
                value={draft.title}
                disabled={pending}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={save}
                disabled={!dirty || pending || conflict}
              >
                {pending ? "Please wait…" : "Save slides"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void download()}
                disabled={dirty || pending || conflict}
              >
                <Download aria-hidden="true" /> Download PowerPoint
              </Button>
            </div>
            <p className="text-muted-foreground text-sm">
              {dirty
                ? "Unsaved edits. Save to download the latest version."
                : notice ||
                  "Saved. The PowerPoint excludes private speaker notes."}
            </p>
          </section>
          <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <section
              aria-labelledby="slide-list-heading"
              className="surface-card min-w-0 space-y-3 p-4"
            >
              <h2 id="slide-list-heading" className="font-serif text-xl">
                Slides ({draft.slides.length})
              </h2>
              <ol className="grid gap-1">
                {draft.slides.map((slide, index) => (
                  <li key={slide.id} className="min-w-0">
                    <Button
                      type="button"
                      variant={slide.id === selectedId ? "outline" : "ghost"}
                      aria-current={
                        slide.id === selectedId ? "true" : undefined
                      }
                      onClick={() => setSelectedId(slide.id)}
                      className="h-auto min-h-11 w-full justify-start py-2 text-left"
                    >
                      <span className="tabular-nums">{index + 1}.</span>
                      <span className="min-w-0 break-words">
                        {slide.title || "Untitled slide"}
                      </span>
                    </Button>
                  </li>
                ))}
              </ol>
              <Button
                type="button"
                variant="outline"
                disabled={
                  pending || draft.slides.length >= teachingSlideLimits.slides
                }
                onClick={addSlide}
              >
                <Plus aria-hidden="true" /> Add slide
              </Button>
            </section>
            <section
              aria-labelledby="slide-edit-heading"
              className="surface-card min-w-0 space-y-5 p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 id="slide-edit-heading" className="font-serif text-xl">
                  Edit slide {selectedIndex + 1}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending || selectedIndex === 0}
                    onClick={() => moveSlide(-1)}
                    aria-label="Move slide up"
                    title="Move slide up"
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={
                      pending || selectedIndex === draft.slides.length - 1
                    }
                    onClick={() => moveSlide(1)}
                    aria-label="Move slide down"
                    title="Move slide down"
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={pending || draft.slides.length <= 1}
                    onClick={removeSlide}
                    aria-label="Remove slide"
                    title="Remove slide"
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <div
                className="bg-muted border-border min-h-36 space-y-3 rounded-xl border p-4 break-words sm:p-6"
                aria-label="Classroom slide preview"
                role="region"
              >
                <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
                  Classroom preview
                </p>
                <p className="font-serif text-2xl">
                  {selected.title || "Untitled slide"}
                </p>
                <ul
                  className={cn(
                    "space-y-1 pl-5 text-sm sm:text-base",
                    selected.bullets.some((bullet) => bullet.trim()) &&
                      "list-disc",
                  )}
                >
                  {selected.bullets.map(
                    (bullet, index) =>
                      bullet.trim() && <li key={index}>{bullet}</li>,
                  )}
                </ul>
              </div>
              <fieldset disabled={pending} className="min-w-0 space-y-4">
                <legend className="sr-only">Slide content</legend>
                <div className="space-y-2">
                  <Label htmlFor="slide-title">Slide title</Label>
                  <Input
                    id="slide-title"
                    maxLength={teachingSlideLimits.title}
                    value={selected.title}
                    onChange={(event) =>
                      updateSlide({ title: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Bullet points</p>
                  <p className="text-muted-foreground text-sm">
                    Up to {teachingSlideLimits.bullets} points,{" "}
                    {teachingSlideLimits.bullet} characters each.
                  </p>
                  {selected.bullets.map((bullet, index) => (
                    <div className="flex items-center gap-2" key={index}>
                      <Input
                        aria-label={`Bullet ${index + 1}`}
                        value={bullet}
                        maxLength={teachingSlideLimits.bullet}
                        onChange={(event) =>
                          updateSlide({
                            bullets: selected.bullets.map((item, current) =>
                              current === index ? event.target.value : item,
                            ),
                          })
                        }
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove bullet ${index + 1}`}
                        onClick={() =>
                          updateSlide({
                            bullets: selected.bullets.filter(
                              (_, current) => current !== index,
                            ),
                          })
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      selected.bullets.length >= teachingSlideLimits.bullets
                    }
                    onClick={() =>
                      updateSlide({ bullets: [...selected.bullets, ""] })
                    }
                  >
                    <Plus aria-hidden="true" /> Add bullet
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slide-notes">Private speaker notes</Label>
                  <p
                    id="slide-notes-help"
                    className="text-muted-foreground text-sm"
                  >
                    Only you can see these. They are not included in the
                    PowerPoint.
                  </p>
                  <Textarea
                    id="slide-notes"
                    aria-describedby="slide-notes-help"
                    maxLength={teachingSlideLimits.notes}
                    value={selected.speakerNotes}
                    onChange={(event) =>
                      updateSlide({ speakerNotes: event.target.value })
                    }
                  />
                </div>
              </fieldset>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
